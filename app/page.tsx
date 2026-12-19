"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp, ArrowLeft, Bookmark, Check, ChevronDown, CircleHelp, Compass, Heart,
  Home, LayoutGrid, Search, SlidersHorizontal, Sparkles, Tag, X,
} from "lucide-react";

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
};

const categories = ["همه", "موبایل", "دیجیتال", "خانه", "زیبایی", "مد و پوشاک"];
const priceCeiling = 300_000_000;

function formatPrice(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function parsePrice(value: string) {
  const normalized = value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  return Number(normalized.replace(/\D/g, "")) || 0;
}

function titleSeller(seller?: Product["seller"]) {
  if (typeof seller === "string") return seller;
  return seller?.name ?? "فروشندهٔ دیجی‌کالا";
}

function ProductCard({ product, index, saved, liked, onSave, onLike }: {
  product: Product; index: number; saved: boolean; liked: boolean;
  onSave: () => void; onLike: () => void;
}) {
  const price = Number(product.price_toman ?? 0);
  const rating = Number(product.rating_stars ?? 0);
  const photo = product.image;
  return (
    <article className="product-card">
      <div className="card-topline">
          <div className="seller-info">
          <span className={`seller-avatar seller-avatar-${index % 5}`}>{["د", "ک", "م", "ن", "آ"][index % 5]}</span>
          <div><strong>{titleSeller(product.seller)}</strong><span>فروشنده در دیجی‌کالا</span></div>
        </div>
        <span className="icon-button more-button" aria-hidden="true">•••</span>
      </div>
      <a className="product-photo" href={product.url ?? "https://www.digikala.com/"} target="_blank" rel="noreferrer">
        {photo ? <img src={photo} alt={product.title} loading={index > 2 ? "lazy" : "eager"} /> : <div className="image-placeholder"><Sparkles size={32} /><span>تصویر محصول</span></div>}
        {Number(product.discount_percent) > 0 && <span className="discount-badge">٪{formatPrice(Number(product.discount_percent))} تخفیف</span>}
      </a>
      <div className="product-copy">
        <div className="card-category"><span className="tiny-dot" /> محصول از دیجی‌کالا</div>
        <h2>{product.title}</h2>
        <div className="rating-line"><span className="rating-star">★</span><b>{rating ? formatPrice(rating) : "جدید"}</b><span>{product.rating_count ? `(${formatPrice(product.rating_count)} نظر)` : "امتیاز کاربران"}</span></div>
        <div className="price-line">
          <div><strong>{price ? formatPrice(price) : "برای قیمت، وارد دیجی‌کالا شو"}</strong>{price > 0 && <span>تومان</span>}</div>
          {product.price_before_toman && Number(product.price_before_toman) > price && <del>{formatPrice(Number(product.price_before_toman))}</del>}
        </div>
        <div className="card-actions">
          <a className="visit-button" href={product.url ?? "https://www.digikala.com/"} target="_blank" rel="noreferrer">مشاهده در دیجی‌کالا <ArrowLeft size={16} /></a>
          <button onClick={onLike} className={`reaction-button ${liked ? "is-liked" : ""}`} aria-label={liked ? "برداشتن پسند" : "پسندیدن"} aria-pressed={liked}><Heart size={19} fill={liked ? "currentColor" : "none"} /></button>
          <button onClick={onSave} className={`reaction-button ${saved ? "is-saved" : ""}`} aria-label={saved ? "حذف از ذخیره‌ها" : "ذخیره"} aria-pressed={saved}><Bookmark size={18} fill={saved ? "currentColor" : "none"} /></button>
        </div>
      </div>
    </article>
  );
}

export default function HomePage() {
  const [category, setCategory] = useState("همه");
  const [query, setQuery] = useState("");
  const [searchText, setSearchText] = useState("");
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(100_000_000);
  const [draftMin, setDraftMin] = useState(0);
  const [draftMax, setDraftMax] = useState(100_000_000);
  const [draftCategory, setDraftCategory] = useState("همه");
  const [draftSortBy, setDraftSortBy] = useState("popular");
  const [dealsOnly, setDealsOnly] = useState(false);
  const [sortBy, setSortBy] = useState("popular");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [refreshToken, setRefreshToken] = useState(0);
  const [error, setError] = useState("");
  const [savedProducts, setSavedProducts] = useState<Product[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [storageReady, setStorageReady] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const seenIdsRef = useRef(new Set<string>());

  const savedIds = useMemo(() => new Set(savedProducts.map((product) => String(product.id))), [savedProducts]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page), category, min: String(minPrice), max: String(maxPrice), deals: String(dealsOnly),
      sort: sortBy,
    });
    if (query) params.set("q", query);
    return params.toString();
  }, [page, category, minPrice, maxPrice, dealsOnly, sortBy, query]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("digistagram:saved-products") ?? "[]");
      const liked = JSON.parse(window.localStorage.getItem("digistagram:liked-products") ?? "[]");
      if (Array.isArray(saved)) setSavedProducts(saved);
      if (Array.isArray(liked)) setLikedIds(new Set(liked.map(String)));
    } catch {
      window.localStorage.removeItem("digistagram:saved-products");
      window.localStorage.removeItem("digistagram:liked-products");
    } finally {
      setStorageReady(true);
    }
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    window.localStorage.setItem("digistagram:saved-products", JSON.stringify(savedProducts));
    window.localStorage.setItem("digistagram:liked-products", JSON.stringify([...likedIds]));
  }, [savedProducts, likedIds, storageReady]);

  useEffect(() => {
    if (savedOnly) {
      setLoading(false);
      return;
    }
    let active = true;
    const controller = new AbortController();
    if (page === 1) seenIdsRef.current = new Set();
    loadingRef.current = true;
    setLoading(true);
    setError("");
    fetch(`/api/feed?${queryString}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "دریافت محصولات ناموفق بود");
        if (!active) return;
        const freshItems = (result.items as Product[]).filter((product) => {
          const id = String(product.id);
          if (!product.id || seenIdsRef.current.has(id)) return false;
          seenIdsRef.current.add(id);
          return true;
        });
        setProducts((current) => page === 1 ? freshItems : [...current, ...freshItems]);
        setHasMore(Boolean(result.hasMore) && freshItems.length > 0);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (reason instanceof Error && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "اتصال به دیجی‌کالا برقرار نشد");
        setHasMore(false);
      })
      .finally(() => { if (active) { loadingRef.current = false; setLoading(false); } });
    return () => { active = false; controller.abort(); };
  }, [queryString, page, retryCount, refreshToken, savedOnly]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || savedOnly || products.length === 0 || !hasMore || loading) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !loadingRef.current) {
        loadingRef.current = true;
        setPage((current) => current + 1);
      }
    }, { rootMargin: "500px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, products.length, savedOnly]);

  function refreshFeed(update: () => void) {
    update();
    setProducts([]);
    setPage(1);
    setHasMore(true);
    setError("");
    setRefreshToken((current) => current + 1);
  }

  function applyPrice() {
    const low = Math.max(0, Math.min(draftMin, draftMax));
    const high = Math.min(priceCeiling, Math.max(draftMin, draftMax));
    setDraftMin(low); setDraftMax(high);
    refreshFeed(() => { setMinPrice(low); setMaxPrice(high); });
  }

  function toggleSaved(product: Product) {
    const id = String(product.id);
    setSavedProducts((current) => current.some((item) => String(item.id) === id)
      ? current.filter((item) => String(item.id) !== id)
      : [product, ...current]);
  }

  function toggleLiked(id: string) {
    setLikedIds((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function runSearch(event: React.FormEvent) {
    event.preventDefault();
    refreshFeed(() => { setQuery(searchText.trim()); setCategory("همه"); setDealsOnly(false); setSortBy("popular"); setSavedOnly(false); });
  }

  function selectCategory(item: string) {
    refreshFeed(() => {
      setCategory(item);
      setQuery("");
      setSearchText("");
      setDealsOnly(false);
      setSortBy("popular");
      setSavedOnly(false);
    });
  }

  function selectSuggestedQuery(value: string) {
    setSearchText(value);
    refreshFeed(() => { setQuery(value); setCategory("همه"); setDealsOnly(false); setSortBy("popular"); setSavedOnly(false); });
  }

  function returnToFeed() {
    refreshFeed(() => setSavedOnly(false));
  }

  function openMobileFilters() {
    setDraftMin(minPrice);
    setDraftMax(maxPrice);
    setDraftCategory(category);
    setDraftSortBy(sortBy);
    setMobileFiltersOpen(true);
  }

  function applyMobileFilters() {
    const low = Math.max(0, Math.min(draftMin, draftMax));
    const high = Math.min(priceCeiling, Math.max(draftMin, draftMax));
    setDraftMin(low);
    setDraftMax(high);
    refreshFeed(() => {
      setMinPrice(low);
      setMaxPrice(high);
      setCategory(draftCategory);
      setSortBy(draftSortBy);
      setQuery("");
      setSearchText("");
      setDealsOnly(false);
      setSavedOnly(false);
    });
    setMobileFiltersOpen(false);
  }

  function focusSearch() {
    returnToFeed();
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => document.querySelector<HTMLInputElement>(".search-box input")?.focus(), 250);
  }

  const visibleProducts = savedOnly
    ? savedProducts.filter((product) => Number(product.price_toman ?? 0) >= minPrice && Number(product.price_toman ?? 0) <= maxPrice)
    : products;
  const sortOptions = [
    { value: "popular", label: "محبوب‌ترین" },
    { value: "newest", label: "جدیدترین" },
    { value: "cheapest", label: "ارزان‌ترین" },
    { value: "buyers_choice", label: "انتخاب خریداران" },
    ...(dealsOnly ? [{ value: "biggest_discount", label: "بیشترین تخفیف" }] : []),
  ];
  const sortLabel = sortOptions.find((option) => option.value === sortBy)?.label ?? "محبوب‌ترین";
  const priceLabel = `${minPrice ? formatPrice(minPrice) : "هر قیمتی"} تا ${formatPrice(maxPrice)} تومان`;

  return (
    <main className="site-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#top" aria-label="دیجی‌استگرام خانه"><span className="brand-mark">d</span><span>دیجی<span>استگرام</span></span></a>
          <form className="search-box" onSubmit={runSearch}><Search size={19} /><input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="دنبال چی می‌گردی؟" /><kbd>⌘ K</kbd></form>
          <div className="top-actions"><button className={`saved-top ${savedOnly ? "active" : ""}`} onClick={() => savedOnly ? returnToFeed() : setSavedOnly(true)}><Bookmark size={17} /><span>{savedOnly ? "بازگشت به فید" : "ذخیره‌شده‌ها"}</span></button><span className="profile-avatar">آ</span></div>
        </div>
      </header>

      <div className="main-layout" id="top">
      <aside className="left-sidebar">
          <div className="side-menu">
            <button className={`side-link ${!savedOnly ? "active" : ""}`} onClick={returnToFeed}><Home size={19} /><span>فید خانه</span></button>
            <button className="side-link" onClick={() => { returnToFeed(); document.querySelector(".category-tabs")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><Compass size={19} /><span>اکتشاف</span></button>
            <button className={`side-link ${savedOnly ? "active" : ""}`} onClick={() => setSavedOnly(true)}><Bookmark size={19} /><span>ذخیره‌شده‌ها</span><span className="menu-count">{formatPrice(savedIds.size)}</span></button>
          </div>
          <div className="sidebar-rule" />
          <div className="sidebar-title">دسته‌بندی‌ها</div>
          {categories.slice(1).map((item, i) => <button key={item} className="category-side" onClick={() => selectCategory(item)}><span className={`category-emoji category-emoji-${i}`}>{["▣", "◈", "⌂", "✿", "◇"][i]}</span>{item}<ArrowLeft size={14} /></button>)}
          <div className="sidebar-tip"><Sparkles size={17} /><strong>چیزهای خوب، راحت پیدا می‌شن.</strong><span>فیدت رو با بودجه‌ات هماهنگ کن.</span></div>
          <div className="sidebar-footer">© دیجی‌استگرام ۱۴۰۴ <span>یک تجربهٔ مستقل برای کشف محصول</span></div>
        </aside>

        <section className="feed-column">
          <div className="welcome-banner">
            <div className="welcome-shape shape-one" /><div className="welcome-shape shape-two" />
            <div className="welcome-content"><span className="eyebrow"><Sparkles size={14} /> محصول خوب، خودش پیدات می‌کنه</span><h1>اسکرول کن، <em>کشف کن.</em></h1><p>چیزهایی که دوست داری، با قیمتی که می‌خوای.</p></div>
            <div className="banner-art"><div className="banner-sparkle">✳</div><div className="banner-card banner-card-back"/><div className="banner-card banner-card-front"><span>٪</span></div><div className="banner-orbit"/></div>
          </div>

          <div className="feed-toolbar">
            <div className="feed-title"><div><span className="live-dot"/><h2>{savedOnly ? "ذخیره‌شده‌ها" : query ? `نتایج «${query}»` : dealsOnly ? "تخفیف‌های داغ" : "پیشنهادهای امروز"}</h2></div><p>{savedOnly ? "محصولاتی که برای بعد نگه داشتی" : "محصولاتی که ارزش دیدن دارن"}</p></div>
            <button className="mobile-filter-toggle" onClick={openMobileFilters}><SlidersHorizontal size={16} /> فیلتر و مرتب‌سازی</button>
            {!savedOnly && <div className="sort-control"><button className="sort-button" aria-expanded={sortMenuOpen} onClick={() => setSortMenuOpen((value) => !value)}><ArrowDownUp size={15} /> {sortLabel} <ChevronDown size={14} /></button>{sortMenuOpen && <div className="sort-menu">{sortOptions.map((option) => <button key={option.value} className={sortBy === option.value ? "selected" : ""} onClick={() => { setSortMenuOpen(false); refreshFeed(() => setSortBy(option.value)); }}>{option.label}</button>)}</div>}</div>}
          </div>

          <div className="category-tabs" role="tablist" aria-label="دسته‌های محصولات">
            {categories.map((item) => <button role="tab" aria-selected={category === item} key={item} className={category === item ? "selected" : ""} onClick={() => selectCategory(item)}>{item}</button>)}
            <button className={`deal-tab ${dealsOnly ? "selected" : ""}`} onClick={() => refreshFeed(() => { const next = !dealsOnly; setDealsOnly(next); setSortBy(next ? "biggest_discount" : "popular"); setSavedOnly(false); setCategory("همه"); setQuery(""); })}><Tag size={14} /> تخفیف‌دارها</button>
          </div>

          <section className="price-filter" aria-label="فیلتر بازه قیمت">
            <div className="filter-heading"><div className="filter-icon"><SlidersHorizontal size={17} /></div><div><strong>محدودهٔ قیمت</strong><span>محصولات رو با بودجه‌ات هماهنگ کن</span></div><button onClick={() => { setDraftMin(0); setDraftMax(priceCeiling); refreshFeed(() => { setMinPrice(0); setMaxPrice(priceCeiling); }); }} className="reset-button">پاک کردن</button></div>
            <div className="price-inputs"><label><span>از</span><input inputMode="numeric" value={draftMin ? formatPrice(draftMin) : "۰"} onChange={(e) => setDraftMin(parsePrice(e.target.value))} /><small>تومان</small></label><span className="range-divider">تا</span><label><span>تا</span><input inputMode="numeric" value={formatPrice(draftMax)} onChange={(e) => setDraftMax(Math.min(priceCeiling, parsePrice(e.target.value)))} /><small>تومان</small></label><button onClick={applyPrice} className="apply-filter">اعمال فیلتر <Check size={15} /></button></div>
            <div className="range-wrap"><input aria-label="حداقل قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMin} onChange={(e) => setDraftMin(Math.min(Number(e.target.value), draftMax))} /><input aria-label="حداکثر قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMax} onChange={(e) => setDraftMax(Math.max(Number(e.target.value), draftMin))} /></div>
            <div className="range-labels"><span>۰ تومان</span><span>{formatPrice(priceCeiling)} تومان</span></div>
            <div className="active-filter"><span className="filter-check"><Check size={11} /></span>نمایش محصولات در بازهٔ <b>{priceLabel}</b></div>
          </section>

          <div className="feed-list">
            {visibleProducts.map((product, index) => {
              const id = String(product.id);
              return <ProductCard key={id} product={product} index={index} saved={savedIds.has(id)} liked={likedIds.has(id)} onSave={() => toggleSaved(product)} onLike={() => toggleLiked(id)} />;
            })}
            {!savedOnly && loading && <div className="loading-state"><span className="spinner" />داریم پیشنهادهای تازه رو پیدا می‌کنیم…</div>}
            {!savedOnly && !loading && error && <div className="empty-state"><div className="empty-icon"><CircleHelp size={24} /></div><h3>فعلاً نتونستیم محصولات رو بگیریم</h3><p>{error}</p><button onClick={() => { setHasMore(true); setRetryCount((value) => value + 1); }}>تلاش دوباره</button></div>}
            {!loading && !error && visibleProducts.length === 0 && <div className="empty-state"><div className="empty-icon"><Search size={24} /></div><h3>{savedOnly ? "هنوز محصولی ذخیره نکردی" : "توی این بازه محصولی پیدا نشد"}</h3><p>{savedOnly ? "برای نگه‌داشتن محصول، روی آیکن ذخیره در کارت بزن." : "محدودهٔ قیمت رو کمی بازتر کن یا دستهٔ دیگه‌ای رو ببین."}</p>{!savedOnly && <button onClick={() => { setDraftMin(0); setDraftMax(priceCeiling); refreshFeed(() => { setMinPrice(0); setMaxPrice(priceCeiling); }); }}>نمایش همهٔ قیمت‌ها</button>}</div>}
            {!savedOnly && <div ref={sentinel} className="feed-sentinel" />}
            {!savedOnly && !loading && visibleProducts.length > 0 && !hasMore && <div className="end-message">همهٔ پیشنهادهای این صفحه رو دیدی <span>✦</span></div>}
          </div>
        </section>

        <aside className="right-sidebar">
          <div className="right-card budget-card"><div className="right-card-heading"><span className="budget-icon"><SlidersHorizontal size={16} /></span><div><strong>بودجهٔ تو</strong><small>فیدت رو شخصی‌سازی کن</small></div><span className="dots" aria-hidden="true">•••</span></div><div className="budget-copy">هر چیزی که می‌بینی،<br /><b>داخل محدودهٔ انتخاب توئه.</b></div><div className="budget-current"><span>بازهٔ فعلی</span><strong>{priceLabel}</strong></div><button className="edit-budget" onClick={() => document.querySelector(".price-filter")?.scrollIntoView({ behavior: "smooth", block: "center" })}>تغییر محدوده <ArrowLeft size={15} /></button></div>
          <div className="right-card discovery-card"><div className="right-card-heading"><span className="discovery-icon"><Sparkles size={16} /></span><div><strong>برای جست‌وجو</strong><small>چند ایده برای شروع</small></div></div><button className="trend-row" onClick={() => selectSuggestedQuery("هدفون بی سیم")}><span className="trend-number">۰۱</span><span><b>هدفون‌های بی‌سیم</b><small>محصولات صوتی و جانبی</small></span><ArrowLeft size={15} /></button><button className="trend-row" onClick={() => selectSuggestedQuery("چراغ خواب")}><span className="trend-number">۰۲</span><span><b>وسایل دکور مینیمال</b><small>برای خانه و اتاق</small></span><ArrowLeft size={15} /></button><button className="trend-row" onClick={() => selectSuggestedQuery("ماگ")}><span className="trend-number">۰۳</span><span><b>ماگ‌های خاص</b><small>لوازم روزمره و هدیه</small></span><ArrowLeft size={15} /></button></div>
          <div className="right-note"><span>✳</span><p>قیمت‌ها از دیجی‌کالا دریافت می‌شن و ممکنه تغییر کنن.</p><a href="https://www.digikala.com/" target="_blank" rel="noreferrer">دربارهٔ فید <ArrowLeft size={13} /></a></div>
        </aside>
      </div>
      <nav className="mobile-nav" aria-label="منوی اصلی موبایل">
        <button className={!savedOnly && category === "همه" && !query ? "active" : ""} aria-current={!savedOnly && category === "همه" && !query ? "page" : undefined} onClick={returnToFeed}><Home size={20} /><span>خانه</span></button>
        <button className={!savedOnly && category !== "همه" ? "active" : ""} aria-current={!savedOnly && category !== "همه" ? "page" : undefined} onClick={() => { returnToFeed(); document.querySelector(".category-tabs")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><LayoutGrid size={20} /><span>دسته‌ها</span></button>
        <button className={query ? "active" : ""} aria-current={query ? "page" : undefined} onClick={focusSearch}><Search size={20} /><span>جست‌وجو</span></button>
        <button className={savedOnly ? "active" : ""} aria-current={savedOnly ? "page" : undefined} onClick={() => setSavedOnly(true)}><Bookmark size={20} /><span>ذخیره‌ها</span>{savedIds.size > 0 && <b className="mobile-nav-count">{formatPrice(savedIds.size)}</b>}</button>
      </nav>
      {mobileFiltersOpen && <div className="filter-sheet-backdrop" onClick={() => setMobileFiltersOpen(false)}>
        <section className="filter-sheet" role="dialog" aria-modal="true" aria-labelledby="filter-sheet-title" onClick={(event) => event.stopPropagation()}>
          <div className="filter-sheet-heading"><div><span>فیدت رو دقیق‌تر کن</span><h2 id="filter-sheet-title">فیلتر و مرتب‌سازی</h2></div><button aria-label="بستن فیلترها" onClick={() => setMobileFiltersOpen(false)}><X size={20} /></button></div>
          <div className="filter-sheet-section"><strong>دسته‌بندی</strong><div className="filter-sheet-options category-options">{categories.map((item) => <button key={item} className={draftCategory === item ? "selected" : ""} onClick={() => setDraftCategory(item)}>{item}</button>)}</div></div>
          <div className="filter-sheet-section"><div className="sheet-section-title"><strong>محدودهٔ قیمت</strong><button onClick={() => { setDraftMin(0); setDraftMax(priceCeiling); }}>پاک کردن</button></div><div className="price-inputs"><label><span>از</span><input inputMode="numeric" value={draftMin ? formatPrice(draftMin) : "۰"} onChange={(e) => setDraftMin(parsePrice(e.target.value))} /><small>تومان</small></label><span className="range-divider">تا</span><label><span>تا</span><input inputMode="numeric" value={formatPrice(draftMax)} onChange={(e) => setDraftMax(Math.min(priceCeiling, parsePrice(e.target.value)))} /><small>تومان</small></label></div><div className="range-wrap"><input aria-label="حداقل قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMin} onChange={(e) => setDraftMin(Math.min(Number(e.target.value), draftMax))} /><input aria-label="حداکثر قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMax} onChange={(e) => setDraftMax(Math.max(Number(e.target.value), draftMin))} /></div><div className="range-labels"><span>۰ تومان</span><span>{formatPrice(priceCeiling)} تومان</span></div></div>
          <div className="filter-sheet-section"><strong>مرتب‌سازی</strong><div className="filter-sheet-options sort-options">{sortOptions.map((option) => <button key={option.value} className={draftSortBy === option.value ? "selected" : ""} onClick={() => setDraftSortBy(option.value)}>{option.label}</button>)}</div></div>
          <div className="filter-sheet-actions"><button onClick={() => setMobileFiltersOpen(false)} className="cancel-filters">لغو</button><button onClick={applyMobileFilters} className="apply-filter">نمایش محصولات <Check size={15} /></button></div>
        </section>
      </div>}
    </main>
  );
}
