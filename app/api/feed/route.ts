import { NextRequest, NextResponse } from "next/server";
import { interestOptions, type FeedPriority } from "@/lib/interests";

const MCP_URL = process.env.DIGIKALA_MCP_URL ?? "https://digikala-mcp.mmdju.workers.dev/mcp";

type Product = {
  id: string | number;
  title: string;
  price_toman?: number;
  price_before_toman?: number;
  discount_percent?: number;
  rating_stars?: number;
  rating_count?: number;
  seller?: string | { name?: string };
  image?: string;
  url?: string;
  badges?: string[];
  interest_id?: string;
  discovery_label?: string;
  discovery_query?: string;
};

function decodeMcpBody(raw: string) {
  const candidates = raw
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim());
  const body = candidates.at(-1) ?? raw;
  return JSON.parse(body);
}

function extractPayload(response: Record<string, unknown>) {
  const result = (response.result ?? response) as Record<string, unknown>;
  if (result.isError) {
    const content = result.content as Array<{ text?: string }> | undefined;
    throw new Error(content?.[0]?.text ?? "جست‌وجوی دیجی‌کالا ناموفق بود");
  }
  if (result.structuredContent && typeof result.structuredContent === "object") return result.structuredContent;
  const content = result.content as Array<{ text?: string }> | undefined;
  if (content?.[0]?.text) {
    try { return JSON.parse(content[0].text); } catch { /* handled below */ }
  }
  return result;
}

async function callTool(name: string, args: Record<string, unknown>) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(MCP_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: Date.now() + attempt, method: "tools/call", params: { name, arguments: args } }),
      next: { revalidate: 45 },
      signal: AbortSignal.timeout(25000),
    });
    if (response.status === 429 && attempt === 0) {
      const retryAfter = Number(response.headers.get("retry-after"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 1200) : 450;
      await new Promise((resolve) => setTimeout(resolve, delay));
      continue;
    }
    if (response.status === 429) throw new Error("سرویس محصولات فعلاً درخواست‌های زیادی دریافت کرده؛ کمی بعد دوباره تلاش کن.");
    if (!response.ok) throw new Error(`Digikala service returned ${response.status}`);
    return extractPayload(decodeMcpBody(await response.text())) as Record<string, unknown>;
  }
  throw new Error("دریافت محصولات ناموفق بود");
}

function getProducts(payload: Record<string, unknown>): Product[] {
  const items = payload.items ?? payload.products;
  return Array.isArray(items) ? items as Product[] : [];
}

async function settleWithConcurrency<T, R>(items: T[], concurrency: number, mapper: (item: T) => Promise<R>) {
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let nextIndex = 0;
  async function runWorker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      try {
        results[index] = { status: "fulfilled", value: await mapper(items[index]) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, runWorker));
  return results;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const requestedPage = Number(params.get("page") ?? 1);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100) : 1;
  const category = params.get("category") ?? "همه";
  const query = (params.get("q") ?? "").trim().slice(0, 120);
  const requestedMin = Number(params.get("min") ?? 0);
  const requestedMax = Number(params.get("max") ?? 100_000_000);
  const excludedIds = new Set((params.get("exclude") ?? "").slice(0, 8_000).split(",").map((id) => id.trim()).filter((id) => id.length > 0 && id.length <= 80).slice(0, 200));
  if (!Number.isFinite(requestedMin) || !Number.isFinite(requestedMax) || requestedMin < 0 || requestedMax < 0) {
    return NextResponse.json({ error: "بازهٔ قیمت معتبر نیست" }, { status: 400 });
  }
  const minPrice = Math.min(requestedMin, requestedMax);
  const maxPrice = Math.max(requestedMin, requestedMax);
  const dealsOnly = params.get("deals") === "true";
  const mode = params.get("mode") === "for-you" ? "for-you" : "home";
  const sortValues = new Set(["relevance", "popular", "newest", "best_selling", "cheapest", "expensive", "fastest", "buyers_choice", "featured", "biggest_discount"]);
  const requestedSort = params.get("sort") ?? (dealsOnly ? "biggest_discount" : "popular");
  const sort = sortValues.has(requestedSort) ? requestedSort : "popular";
  const args: Record<string, unknown> = { page, limit: 20 };
  if (minPrice > 0) args.min_price_toman = minPrice;
  if (maxPrice < 1_000_000_000) args.max_price_toman = maxPrice;

  try {
    let payload: Record<string, unknown>;
    if (mode === "for-you") {
      const requestedInterestIds = (params.get("interests") ?? "").split(",").filter(Boolean);
      const selected = interestOptions.filter((interest) => requestedInterestIds.includes(interest.id)).slice(0, 5);
      if (selected.length === 0) {
        return NextResponse.json({ error: "برای فید شخصی، علاقه‌ای انتخاب نشده است" }, { status: 400 });
      }
      let requestedAffinity: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(params.get("query-affinity") ?? "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) requestedAffinity = parsed as Record<string, unknown>;
      } catch { /* Ignore invalid client-side preference data. */ }
      const affinity = new Map<string, number>();
      for (const interest of selected) {
        for (const query of interest.queries) {
          const key = `${interest.id}:${query}`;
          const score = requestedAffinity[key];
          if (typeof score === "number" && Number.isFinite(score)) affinity.set(key, Math.max(-8, Math.min(8, score)));
        }
      }
      const priority = params.get("priority") as FeedPriority;
      const interestSort = priority === "affordable" ? "cheapest" : priority === "discounts" ? "biggest_discount" : "popular";
      const queryTargets: Array<{ interest: typeof selected[number]; query: string; affinity: number }> = [];
      const perInterestCount = new Map<string, number>();
      const candidates = selected.flatMap((interest, interestRank) => interest.queries.map((query, queryRank) => ({
          interest,
          query,
          affinity: affinity.get(`${interest.id}:${query}`) ?? 0,
          score: (affinity.get(`${interest.id}:${query}`) ?? 0) * 1.25 + (selected.length - interestRank) * 0.12 + (queryRank === 0 ? 0.35 : 0),
        }))).sort((a, b) => b.score - a.score || a.query.localeCompare(b.query));
      for (const candidate of candidates) {
        if (queryTargets.length >= 8) break;
        if ((perInterestCount.get(candidate.interest.id) ?? 0) >= 3) continue;
        queryTargets.push(candidate);
        perInterestCount.set(candidate.interest.id, (perInterestCount.get(candidate.interest.id) ?? 0) + 1);
      }
      const results = await settleWithConcurrency(queryTargets, 3, async ({ interest, query, affinity: queryScore }) => ({
        interest,
        query,
        affinity: queryScore,
        payload: await callTool("search_digikala", {
          ...args,
          query,
          sort: interestSort,
        }),
      }));
      const successful = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      if (successful.length === 0) {
        const failure = results.find((result) => result.status === "rejected");
        throw failure?.status === "rejected" ? failure.reason : new Error("پیشنهادهای شخصی دریافت نشدند");
      }
      const queryLabels: Record<string, string> = {
        "گوشی موبایل": "گوشی‌های موبایل",
        "گوشی سامسونگ": "گوشی‌های سامسونگ",
        "گوشی شیائومی": "گوشی‌های شیائومی",
        "قاب گوشی موبایل": "قاب و لوازم جانبی",
        "شارژر گوشی": "شارژرها",
        "پاوربانک": "پاوربانک‌ها",
        "هدفون بی سیم": "هدفون‌های بی‌سیم",
        "اسپیکر بلوتوثی": "اسپیکرهای بلوتوثی",
        "ایرپاد": "ایرپادها و هندزفری‌ها",
        "ساندبار": "ساندبارها",
        "میکروفون استودیویی": "میکروفون‌های استودیویی",
        "لپ تاپ کامپیوتر": "لپ‌تاپ‌ها",
        "کارت گرافیک": "قطعات PC",
        "مانیتور کامپیوتر": "مانیتورها",
        "کنسول بازی": "کنسول‌ها",
        "موس گیمینگ": "موس‌های گیمینگ",
        "کیبورد گیمینگ": "کیبوردهای گیمینگ",
        "مانیتور گیمینگ": "مانیتورهای گیمینگ",
        "صندلی گیمینگ": "صندلی‌های گیمینگ",
        "دسته بازی": "دسته‌های بازی",
        "پردازنده کامپیوتر": "پردازنده‌ها",
        "مادربرد کامپیوتر": "مادربردها",
        "کیس کامپیوتر": "کیس‌های کامپیوتر",
        "میز گیمینگ": "میزهای گیمینگ",
        "دکور خانه": "دکور خانه",
        "چراغ خواب": "چراغ‌های دکوراتیو",
        "فرش": "فرش‌ها",
        "مبلمان": "مبلمان",
        "گلدان دکوراتیو": "گلدان‌های دکوراتیو",
        "لوازم آشپزخانه": "لوازم آشپزخانه",
        "اسپرسوساز": "اسپرسوسازها",
        "سرخ کن": "سرخ‌کن‌ها",
        "سرویس قابلمه": "سرویس‌های پخت‌وپز",
        "قهوه ساز": "قهوه‌سازها",
        "مراقبت پوست مو": "مراقبت پوست و مو",
        "ضد آفتاب": "ضدآفتاب‌ها",
        "سرم پوست": "سرم‌های پوستی",
        "شامپو": "شامپوها",
        "ماسک مو": "ماسک‌های مو",
        "لوازم آرایشی": "لوازم آرایش",
        "رژ لب": "رژلب‌ها",
        "ریمل": "ریمل‌ها",
        "کرم پودر": "کرم‌پودرها",
        "عطر زنانه": "عطرها",
        "مد و پوشاک": "پوشاک و اکسسوری",
        "کفش زنانه": "کفش‌های زنانه",
        "کفش مردانه": "کفش‌های مردانه",
        "کیف زنانه": "کیف‌ها",
        "ساعت مچی": "ساعت‌های مچی",
        "لوازم ورزشی سفر": "ورزش و سفر",
        "دمبل": "تجهیزات تمرین",
        "کفش ورزشی": "کفش‌های ورزشی",
        "کوله پشتی": "کوله‌پشتی‌ها",
        "دوچرخه": "دوچرخه‌ها",
        "کتاب": "کتاب‌ها",
        "رمان فارسی": "رمان‌ها",
        "کتاب روانشناسی": "کتاب‌های روانشناسی",
        "دفتر": "دفترها",
        "لوازم تحریر": "لوازم تحریر",
        "اسباب بازی کودک": "اسباب‌بازی‌ها",
        "لگو اسباب بازی": "لگو و ساختنی‌ها",
        "عروسک": "عروسک‌ها",
        "بازی فکری کودک": "بازی‌های فکری",
        "کالسکه کودک": "کالسکه و لوازم کودک",
      };
      const weightedBuckets = successful.map(({ interest, query, affinity: queryScore, payload: resultPayload }) => ({
        products: getProducts(resultPayload)
          .filter((product) => {
            const price = Number(product.price_toman ?? 0);
            return price >= minPrice && price <= maxPrice && !excludedIds.has(String(product.id));
          })
          .map((product) => ({ ...product, interest_id: interest.id, discovery_label: queryLabels[query] ?? query, discovery_query: query })),
        weight: Math.max(0.55, Math.min(2.5, 1 + queryScore * 0.22)),
        cursor: 0,
      }));
      const interleaved: Product[] = [];
      const seen = new Set<string>();
      // Give every selected discovery path a first chance, then let stronger signals
      // earn more slots while keeping a visible mix of the user's other interests.
      for (const bucket of weightedBuckets) {
        const product = bucket.products[bucket.cursor++];
        if (product && !seen.has(String(product.id))) {
          seen.add(String(product.id));
          interleaved.push(product);
        }
      }
      while (interleaved.length < 20) {
        let nextBucket: typeof weightedBuckets[number] | undefined;
        let bestScore = Number.POSITIVE_INFINITY;
        for (const bucket of weightedBuckets) {
          if (bucket.cursor >= bucket.products.length) continue;
          const score = bucket.cursor / bucket.weight;
          if (score < bestScore) { bestScore = score; nextBucket = bucket; }
        }
        if (!nextBucket) break;
        const product = nextBucket.products[nextBucket.cursor++];
        if (!seen.has(String(product.id))) {
          seen.add(String(product.id));
          interleaved.push(product);
        }
      }
      const hasMore = successful.some(({ payload: resultPayload }) => Number(resultPayload.total_pages ?? 0) > page);
      return NextResponse.json({ items: interleaved, page, hasMore: hasMore && interleaved.length > 0, source: "digikala" }, {
        headers: { "Cache-Control": "s-maxage=45, stale-while-revalidate=180" },
      });
    }
    if ((category === "همه" && !query) || dealsOnly) {
      // best_selling is a single unpaged shelf; the main incredible-offers list is paged.
      payload = await callTool("incredible_offers", {
        ...args,
        section: "incredible",
        sort,
      });
    } else {
      const categoryQueries: Record<string, string> = {
        "همه": "",
        "موبایل": "گوشی موبایل",
        "دیجیتال": "کالای دیجیتال",
        "خانه": "خانه و آشپزخانه",
        "زیبایی": "آرایشی بهداشتی",
        "مد و پوشاک": "مد و پوشاک",
      };
      payload = await callTool("search_digikala", {
        ...args,
        query: query || categoryQueries[category] || category,
        sort,
      });
    }

    const categoryInterest: Record<string, string> = {
      "موبایل": "mobile",
      "خانه": "home",
      "زیبایی": "beauty",
      "مد و پوشاک": "fashion",
    };
    const items = [...new Map(getProducts(payload).filter((product) => {
      const price = Number(product.price_toman ?? 0);
      return price >= minPrice && price <= maxPrice;
    }).map((product) => [String(product.id), categoryInterest[category] ? { ...product, interest_id: categoryInterest[category] } : product])).values()];
    const totalPages = Number(payload.total_pages ?? 0);
    return NextResponse.json({
      items,
      page,
      hasMore: Number.isFinite(totalPages) && totalPages > page && items.length > 0,
      source: "digikala",
    }, { headers: { "Cache-Control": "s-maxage=45, stale-while-revalidate=180" } });
  } catch (error) {
    return NextResponse.json({
      items: [],
      page,
      hasMore: false,
      source: "digikala",
      error: error instanceof Error ? error.message : "دریافت محصولات ناموفق بود",
    }, { status: 502 });
  }
}
