"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp, ArrowLeft, Bookmark, Check, ChevronDown, CircleHelp, Heart,
  Home, RefreshCw, Search, SlidersHorizontal, Sparkles, Tag, ThumbsDown, X,
} from "lucide-react";
import {
  feedPriorities, interestOptions, SEARCH_DRAFT_KEY, USER_DRAFT_KEY, USER_PROFILE_KEY, USER_SIGNALS_KEY,
  type FeedPriority, type InterestId, type OnboardingDraft, type UserProfile,
} from "@/lib/interests";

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
  interest_id?: InterestId;
  discovery_label?: string;
};

type UserSignal = { productId: string; interestId?: InterestId; kind: "like" | "save" | "dismiss" | "click"; at: number };
type View = "home" | "forYou" | "saved";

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

function OnboardingWizard({ onComplete, initialDraft, isEditing = false, onClose }: { onComplete: (profile: UserProfile) => void; initialDraft: OnboardingDraft | null; isEditing?: boolean; onClose?: () => void }) {
  const [step, setStep] = useState<0 | 1 | 2>(initialDraft?.step ?? 0);
  const [selectedInterests, setSelectedInterests] = useState<InterestId[]>(initialDraft?.interests ?? []);
  const [minPrice, setMinPrice] = useState(initialDraft?.minPrice ?? 0);
  const [maxPrice, setMaxPrice] = useState(initialDraft?.maxPrice ?? priceCeiling);
  const [priority, setPriority] = useState<FeedPriority | null>(initialDraft?.priority ?? null);
  const canContinue = step === 0 ? selectedInterests.length >= 3 : step === 1 ? minPrice <= maxPrice : priority !== null;

  useEffect(() => {
    if (isEditing) return;
    window.localStorage.setItem(USER_DRAFT_KEY, JSON.stringify({ step, interests: selectedInterests, minPrice, maxPrice, priority }));
  }, [step, selectedInterests, minPrice, maxPrice, priority, isEditing]);

  function toggleInterest(id: InterestId) {
    setSelectedInterests((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : current.length < 5 ? [...current, id] : current);
  }

  function advance() {
    if (!canContinue) return;
    if (step < 2) setStep((current) => (current + 1) as 0 | 1 | 2);
    else if (priority) onComplete({
      version: 1, completedAt: new Date().toISOString(), interests: selectedInterests,
      minPrice, maxPrice, priority,
    });
  }

  return <div className="onboarding-screen">
      <div className="onboarding-brand"><span className="brand-mark">d</span><span>دیجی<span>اسکرول</span></span>{isEditing && onClose && <button className="onboarding-close" aria-label="بستن ویرایش سلیقه" onClick={onClose}><X size={19} /></button>}</div>
    <section className="onboarding-card" aria-labelledby="onboarding-title">
      <div className="onboarding-progress" aria-label={`مرحله ${step + 1} از ۳`}>{[0, 1, 2].map((item) => <span key={item} className={item <= step ? "complete" : ""} />)}</div>
      <span className="onboarding-step">مرحلهٔ {formatPrice(step + 1)} از ۳</span>
      {step === 0 && <>
        <h1 id="onboarding-title">{isEditing ? "سلیقه‌ات را به‌روزرسانی کن" : "چی دوست داری ببینی؟"}</h1>
        <p>حداقل ۳ و حداکثر ۵ علاقه را انتخاب کن تا فیدت را بسازیم.</p>
        <div className="interest-grid">{interestOptions.map((interest) => <button key={interest.id} aria-pressed={selectedInterests.includes(interest.id)} className={selectedInterests.includes(interest.id) ? "selected" : ""} onClick={() => toggleInterest(interest.id)}><span>{selectedInterests.includes(interest.id) ? "✓" : "✳"}</span>{interest.label}</button>)}</div>
        <div className="onboarding-hint">{formatPrice(selectedInterests.length)} از ۵ علاقه انتخاب شده</div>
      </>}
      {step === 1 && <>
        <h1 id="onboarding-title">محدودهٔ بودجه‌ات چقدره؟</h1>
        <p>برای اینکه پیشنهادهای پرت نبینی، یک بازه انتخاب کن. می‌توانی بازه را باز بگذاری.</p>
        <div className="onboarding-price-fields"><label>حداقل قیمت<input inputMode="numeric" value={formatPrice(minPrice)} onChange={(event) => setMinPrice(Math.min(priceCeiling, parsePrice(event.target.value)))} /><small>تومان</small></label><label>حداکثر قیمت<input inputMode="numeric" value={formatPrice(maxPrice)} onChange={(event) => setMaxPrice(Math.min(priceCeiling, parsePrice(event.target.value)))} /><small>تومان</small></label></div>
        <div className="range-wrap onboarding-range"><input aria-label="حداقل بودجه" type="range" min="0" max={priceCeiling} step="500000" value={minPrice} onChange={(event) => setMinPrice(Math.min(Number(event.target.value), maxPrice))} /><input aria-label="حداکثر بودجه" type="range" min="0" max={priceCeiling} step="500000" value={maxPrice} onChange={(event) => setMaxPrice(Math.max(Number(event.target.value), minPrice))} /></div>
        {minPrice > maxPrice && <span className="onboarding-error">حداقل قیمت باید از حداکثر کمتر باشد.</span>}
      </>}
      {step === 2 && <>
        <h1 id="onboarding-title">چی برات مهم‌تره؟</h1>
        <p>این انتخاب فقط ترتیب پیشنهادهای «برای تو» را تعیین می‌کند.</p>
        <div className="priority-list">{feedPriorities.map((item) => <button key={item.id} aria-pressed={priority === item.id} className={priority === item.id ? "selected" : ""} onClick={() => setPriority(item.id)}><span className="priority-radio">{priority === item.id ? "●" : "○"}</span><span><b>{item.label}</b><small>{item.description}</small></span></button>)}</div>
      </>}
      <div className="onboarding-actions">{step > 0 && <button className="onboarding-back" onClick={() => setStep((current) => (current - 1) as 0 | 1 | 2)}>مرحلهٔ قبل</button>}<button className="onboarding-next" disabled={!canContinue} onClick={advance}>{step === 2 ? "ساخت فید من" : "ادامه"}<ArrowLeft size={16} /></button></div>
      <small className="onboarding-local-note">انتخاب‌ها و بازخوردها فقط در همین مرورگر ذخیره می‌شوند.</small>
    </section>
  </div>;
}

function ProductCard({ product, index, saved, liked, onSave, onLike, onDismiss, onProductClick, personalized = false }: {
  product: Product; index: number; saved: boolean; liked: boolean;
  onSave: () => void; onLike: () => void; onDismiss?: () => void; onProductClick: () => void; personalized?: boolean;
}) {
  const price = Number(product.price_toman ?? 0);
  const rating = Number(product.rating_stars ?? 0);
  const photo = product.image;
  const interestLabel = interestOptions.find((interest) => interest.id === product.interest_id)?.label;
  return (
    <article className="product-card">
      <div className="card-topline">
          <div className="seller-info">
          <span className={`seller-avatar seller-avatar-${index % 5}`}>{["د", "ک", "م", "ن", "آ"][index % 5]}</span>
          <div><strong>{titleSeller(product.seller)}</strong><span>فروشنده در دیجی‌کالا</span></div>
        </div>
        <span className="icon-button more-button" aria-hidden="true">•••</span>
      </div>
      <a className="product-photo" href={product.url ?? "https://www.digikala.com/"} target="_blank" rel="noreferrer" onClick={onProductClick}>
        {photo ? <img src={photo} alt={product.title} loading={index > 2 ? "lazy" : "eager"} /> : <div className="image-placeholder"><Sparkles size={32} /><span>تصویر محصول</span></div>}
        {Number(product.discount_percent) > 0 && <span className="discount-badge">٪{formatPrice(Number(product.discount_percent))} تخفیف</span>}
      </a>
      <div className="product-copy">
        <div className={`card-category ${personalized ? "interest-match" : ""}`}><span className="tiny-dot" /> {personalized && product.discovery_label ? `کشف از ${product.discovery_label}` : personalized && interestLabel ? `متناسب با علاقهٔ ${interestLabel}` : "محصول از دیجی‌کالا"}</div>
        <h2>{product.title}</h2>
        <div className="rating-line"><span className="rating-star">★</span><b>{rating ? formatPrice(rating) : "جدید"}</b><span>{product.rating_count ? `(${formatPrice(product.rating_count)} نظر)` : "امتیاز کاربران"}</span></div>
        <div className="price-line">
          <div><strong>{price ? formatPrice(price) : "برای قیمت، وارد دیجی‌کالا شو"}</strong>{price > 0 && <span>تومان</span>}</div>
          {product.price_before_toman && Number(product.price_before_toman) > price && <del>{formatPrice(Number(product.price_before_toman))}</del>}
        </div>
        <div className="card-actions">
          <a className="visit-button" href={product.url ?? "https://www.digikala.com/"} target="_blank" rel="noreferrer" onClick={onProductClick}>مشاهده در دیجی‌کالا <ArrowLeft size={16} /></a>
          <button onClick={onLike} className={`reaction-button ${liked ? "is-liked" : ""}`} aria-label={liked ? "برداشتن پسند" : "پسندیدن"} aria-pressed={liked}><Heart size={19} fill={liked ? "currentColor" : "none"} /></button>
          <button onClick={onSave} className={`reaction-button ${saved ? "is-saved" : ""}`} aria-label={saved ? "حذف از ذخیره‌ها" : "ذخیره"} aria-pressed={saved}><Bookmark size={18} fill={saved ? "currentColor" : "none"} /></button>
          {onDismiss && <button onClick={onDismiss} className="reaction-button dismiss-button" aria-label="علاقه ندارم"><ThumbsDown size={17} /></button>}
        </div>
      </div>
    </article>
  );
}

export default function HomePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [onboardingDraft, setOnboardingDraft] = useState<OnboardingDraft | null>(null);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [userSignals, setUserSignals] = useState<UserSignal[]>([]);
  const [activeTab, setActiveTab] = useState<View>("home");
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
  const [products, setProducts] = useState<Product[]>([]);
  const [refreshExclusions, setRefreshExclusions] = useState<string[]>([]);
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
  const [pullDistance, setPullDistance] = useState(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const seenIdsRef = useRef(new Set<string>());
  const touchStartYRef = useRef<number | null>(null);
  const pullDistanceRef = useRef(0);
  const savedOnly = activeTab === "saved";
  const forYouOnly = activeTab === "forYou";

  const savedIds = useMemo(() => new Set(savedProducts.map((product) => String(product.id))), [savedProducts]);
  const dismissedIdsKey = userSignals.filter((signal) => signal.kind === "dismiss").map((signal) => signal.productId).join(",");
  const dismissedIds = useMemo(() => new Set(dismissedIdsKey ? dismissedIdsKey.split(",") : []), [dismissedIdsKey]);
  const rankedInterestIds = useMemo(() => {
    if (!profile) return [];
    const score = new Map<InterestId, number>();
    for (const signal of userSignals) {
      if (!signal.interestId) continue;
      const weight = signal.kind === "save" ? 3 : signal.kind === "like" ? 2 : signal.kind === "click" ? 1 : -1;
      score.set(signal.interestId, (score.get(signal.interestId) ?? 0) + weight);
    }
    return [...profile.interests].sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0));
  }, [profile, userSignals]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (forYouOnly && profile) {
      params.set("mode", "for-you");
      params.set("interests", rankedInterestIds.join(","));
      params.set("min", String(profile.minPrice));
      params.set("max", String(profile.maxPrice));
      params.set("priority", profile.priority);
      if (refreshExclusions.length) params.set("exclude", refreshExclusions.join(","));
    } else {
      params.set("category", category);
      params.set("min", String(minPrice));
      params.set("max", String(maxPrice));
      params.set("deals", String(dealsOnly));
      params.set("sort", sortBy);
      if (query) params.set("q", query);
    }
    return params.toString();
  }, [page, category, minPrice, maxPrice, dealsOnly, sortBy, query, forYouOnly, profile, rankedInterestIds, refreshExclusions]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("digistagram:saved-products") ?? "[]");
      const liked = JSON.parse(window.localStorage.getItem("digistagram:liked-products") ?? "[]");
      const storedProfile = JSON.parse(window.localStorage.getItem(USER_PROFILE_KEY) ?? "null");
      const storedDraft = JSON.parse(window.localStorage.getItem(USER_DRAFT_KEY) ?? "null");
      const signals = JSON.parse(window.localStorage.getItem(USER_SIGNALS_KEY) ?? "[]");
      const homePreferences = JSON.parse(window.localStorage.getItem("digistagram:home-preferences:v1") ?? "null");
      const lastView = window.localStorage.getItem("digistagram:last-view:v1");
      const searchDraft = window.localStorage.getItem(SEARCH_DRAFT_KEY);
      if (Array.isArray(saved)) setSavedProducts(saved);
      if (Array.isArray(liked)) setLikedIds(new Set(liked.map(String)));
      if (Array.isArray(signals)) setUserSignals(signals.filter((signal) => signal && typeof signal.productId === "string").slice(-300));
      if (lastView === "home" || lastView === "forYou" || lastView === "saved") setActiveTab(lastView);
      if (storedProfile?.version === 1 && Array.isArray(storedProfile.interests) && storedProfile.interests.length >= 3 && storedProfile.interests.every((id: string) => interestOptions.some((interest) => interest.id === id)) && Number.isFinite(storedProfile.minPrice) && Number.isFinite(storedProfile.maxPrice) && feedPriorities.some((item) => item.id === storedProfile.priority)) {
        setProfile(storedProfile as UserProfile);
        window.localStorage.removeItem(USER_DRAFT_KEY);
      } else if (storedProfile) {
        window.localStorage.removeItem(USER_PROFILE_KEY);
      }
      if (!storedProfile && storedDraft && [0, 1, 2].includes(storedDraft.step) && Array.isArray(storedDraft.interests) && storedDraft.interests.length <= 5 && storedDraft.interests.every((id: string) => interestOptions.some((interest) => interest.id === id)) && Number.isFinite(storedDraft.minPrice) && Number.isFinite(storedDraft.maxPrice) && (storedDraft.priority === null || feedPriorities.some((item) => item.id === storedDraft.priority))) {
        setOnboardingDraft(storedDraft as OnboardingDraft);
      }
      if (homePreferences && typeof homePreferences === "object") {
        if (categories.includes(homePreferences.category)) setCategory(homePreferences.category);
        if (Number.isFinite(homePreferences.minPrice) && Number.isFinite(homePreferences.maxPrice)) {
          setMinPrice(homePreferences.minPrice); setMaxPrice(homePreferences.maxPrice);
          setDraftMin(homePreferences.minPrice); setDraftMax(homePreferences.maxPrice);
        }
        if (["popular", "newest", "cheapest", "buyers_choice", "biggest_discount"].includes(homePreferences.sortBy)) setSortBy(homePreferences.sortBy);
        if (typeof homePreferences.dealsOnly === "boolean") setDealsOnly(homePreferences.dealsOnly);
        if (typeof homePreferences.query === "string" && homePreferences.query.length <= 120) {
          setQuery(homePreferences.query); setSearchText(homePreferences.query);
        }
      }
      if (searchDraft !== null) setSearchText(searchDraft.slice(0, 120));
    } catch {
      window.localStorage.removeItem(USER_PROFILE_KEY);
      window.localStorage.removeItem(USER_SIGNALS_KEY);
    } finally {
      setStorageReady(true);
    }
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    window.localStorage.setItem("digistagram:saved-products", JSON.stringify(savedProducts));
    window.localStorage.setItem("digistagram:liked-products", JSON.stringify([...likedIds]));
    window.localStorage.setItem(USER_SIGNALS_KEY, JSON.stringify(userSignals.slice(-300)));
  }, [savedProducts, likedIds, userSignals, storageReady]);

  useEffect(() => {
    if (!storageReady || !profile) return;
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  }, [profile, storageReady]);

  useEffect(() => {
    if (storageReady) window.localStorage.setItem("digistagram:last-view:v1", activeTab);
  }, [activeTab, storageReady]);

  useEffect(() => {
    if (!storageReady) return;
    window.localStorage.setItem("digistagram:home-preferences:v1", JSON.stringify({ category, minPrice, maxPrice, sortBy, dealsOnly, query }));
  }, [category, minPrice, maxPrice, sortBy, dealsOnly, query, storageReady]);

  useEffect(() => {
    if (!storageReady || !profile || savedOnly) {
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
          return !(forYouOnly && dismissedIds.has(id));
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
  }, [queryString, page, retryCount, refreshToken, savedOnly, forYouOnly, dismissedIdsKey, storageReady, profile]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || savedOnly || !profile || products.length === 0 || !hasMore || loading) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && !loadingRef.current) {
        loadingRef.current = true;
        setPage((current) => current + 1);
      }
    }, { rootMargin: "500px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, products.length, savedOnly, profile]);

  function refreshFeed(update: () => void) {
    update();
    setProducts([]);
    setPage(1);
    setHasMore(true);
    setError("");
    setRefreshToken((current) => current + 1);
  }

  function refreshForYou() {
    const currentlyShownIds = products.map((product) => String(product.id)).slice(0, 200);
    refreshFeed(() => {
      setRefreshExclusions(currentlyShownIds);
      setActiveTab("forYou");
    });
  }

  function handleTouchStart(event: React.TouchEvent<HTMLElement>) {
    if (!forYouOnly || loading || window.scrollY > 0 || event.touches.length !== 1) return;
    if (event.target instanceof Element && event.target.closest("button, a, input")) return;
    touchStartYRef.current = event.touches[0].clientY;
  }

  function handleTouchMove(event: React.TouchEvent<HTMLElement>) {
    if (touchStartYRef.current === null || !forYouOnly || loading) return;
    const distance = Math.max(0, event.touches[0].clientY - touchStartYRef.current);
    pullDistanceRef.current = Math.min(112, distance * 0.8);
    setPullDistance(pullDistanceRef.current);
  }

  function handleTouchEnd() {
    const shouldRefresh = pullDistanceRef.current >= 72 && forYouOnly && !loading;
    touchStartYRef.current = null;
    pullDistanceRef.current = 0;
    setPullDistance(0);
    if (shouldRefresh) refreshForYou();
  }

  function applyPrice() {
    const low = Math.max(0, Math.min(draftMin, draftMax));
    const high = Math.min(priceCeiling, Math.max(draftMin, draftMax));
    setDraftMin(low); setDraftMax(high);
    refreshFeed(() => { setMinPrice(low); setMaxPrice(high); });
  }

  function toggleSaved(product: Product) {
    const id = String(product.id);
    const removing = savedProducts.some((item) => String(item.id) === id);
    setSavedProducts((current) => removing
      ? current.filter((item) => String(item.id) !== id)
      : [{ ...product, interest_id: undefined }, ...current]);
    setUserSignals((current) => [...current.filter((signal) => !(signal.productId === id && signal.kind === "save")), ...(removing ? [] : [{ productId: id, interestId: product.interest_id, kind: "save" as const, at: Date.now() }])].slice(-300));
  }

  function toggleLiked(product: Product) {
    const id = String(product.id);
    const removing = likedIds.has(id);
    setLikedIds((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
    setUserSignals((current) => [...current.filter((signal) => !(signal.productId === id && signal.kind === "like")), ...(removing ? [] : [{ productId: id, interestId: product.interest_id, kind: "like" as const, at: Date.now() }])].slice(-300));
  }

  function dismissProduct(product: Product) {
    const id = String(product.id);
    setUserSignals((current) => [...current.filter((signal) => !(signal.productId === id && signal.kind === "dismiss")), { productId: id, interestId: product.interest_id, kind: "dismiss" as const, at: Date.now() }].slice(-300));
    setProducts((current) => current.filter((item) => String(item.id) !== id));
  }

  function recordProductClick(product: Product) {
    if (!product.interest_id) return;
    const id = String(product.id);
    setUserSignals((current) => [...current.filter((signal) => !(signal.productId === id && signal.kind === "click")), { productId: id, interestId: product.interest_id, kind: "click" as const, at: Date.now() }].slice(-300));
  }

  function runSearch(event: React.FormEvent) {
    event.preventDefault();
    updateSearchDraft(searchText.trim());
    refreshFeed(() => { setQuery(searchText.trim()); setCategory("همه"); setDealsOnly(false); setSortBy("popular"); setActiveTab("home"); });
  }

  function selectCategory(item: string) {
    refreshFeed(() => {
      setCategory(item);
      setQuery("");
      setSearchText("");
      window.localStorage.removeItem(SEARCH_DRAFT_KEY);
      setDealsOnly(false);
      setSortBy("popular");
      setActiveTab("home");
    });
  }

  function selectSuggestedQuery(value: string) {
    updateSearchDraft(value);
    refreshFeed(() => { setQuery(value); setCategory("همه"); setDealsOnly(false); setSortBy("popular"); setActiveTab("home"); });
  }

  function returnToFeed() {
    setActiveTab("home");
    refreshFeed(() => {});
  }

  function openTab(tab: View) {
    setActiveTab(tab);
    setProducts([]);
    setPage(1);
    setHasMore(true);
    setError("");
    setRefreshToken((current) => current + 1);
  }

  function completeOnboarding(nextProfile: UserProfile) {
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(nextProfile));
    window.localStorage.removeItem(USER_DRAFT_KEY);
    setProfile(nextProfile);
    setMinPrice(nextProfile.minPrice);
    setMaxPrice(nextProfile.maxPrice);
    setDraftMin(nextProfile.minPrice);
    setDraftMax(nextProfile.maxPrice);
    openTab("forYou");
  }

  function updateProfile(nextProfile: UserProfile) {
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(nextProfile));
    refreshFeed(() => {
      setProfile(nextProfile);
      setMinPrice(nextProfile.minPrice);
      setMaxPrice(nextProfile.maxPrice);
      setDraftMin(nextProfile.minPrice);
      setDraftMax(nextProfile.maxPrice);
    });
    setProfileEditorOpen(false);
  }

  function updateSearchDraft(value: string) {
    setSearchText(value);
    window.localStorage.setItem(SEARCH_DRAFT_KEY, value.slice(0, 120));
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
      window.localStorage.removeItem(SEARCH_DRAFT_KEY);
      setDealsOnly(false);
      setActiveTab("home");
    });
    setMobileFiltersOpen(false);
  }

  const visibleProducts = savedOnly
    ? savedProducts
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

  if (!storageReady) return <main className="profile-loading"><span className="spinner" />داریم فیدت رو آماده می‌کنیم…</main>;
  if (!profile) return <OnboardingWizard onComplete={completeOnboarding} initialDraft={onboardingDraft} />;

  return (
    <main className="site-shell" onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchEnd}>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#top" aria-label="دیجی‌اسکرول خانه"><span className="brand-mark">d</span><span>دیجی<span>اسکرول</span></span></a>
          <form className="search-box" onSubmit={runSearch}><Search size={19} /><input value={searchText} onChange={(e) => updateSearchDraft(e.target.value)} placeholder="دنبال چی می‌گردی؟" /><kbd>⌘ K</kbd></form>
          <div className="top-actions"><button className={`saved-top ${savedOnly ? "active" : ""}`} onClick={() => openTab(savedOnly ? "home" : "saved")}><Bookmark size={17} /><span>{savedOnly ? "بازگشت به فید" : "ذخیره‌شده‌ها"}</span></button><button type="button" className="profile-avatar profile-edit-button" aria-label="تنظیم فید" title="تنظیم فید" onClick={() => setProfileEditorOpen(true)}><SlidersHorizontal size={16} /></button></div>
        </div>
      </header>

      {forYouOnly && pullDistance > 0 && <div className={`pull-refresh-indicator ${pullDistance >= 72 ? "ready" : ""}`} style={{ top: `${Math.min(145, 62 + pullDistance)}px` }} aria-live="polite"><RefreshCw size={15} className={pullDistance >= 72 ? "refresh-spinning" : ""} />{pullDistance >= 72 ? "رها کن تا فید تازه شود" : "برای تازه‌سازی، به پایین بکش"}</div>}

      <div className={`main-layout ${forYouOnly ? "for-you-layout" : ""}`} id="top">
      <aside className="left-sidebar">
          <div className="side-menu">
            <button className={`side-link ${activeTab === "home" ? "active" : ""}`} onClick={() => openTab("home")}><Home size={19} /><span>خانه</span></button>
            <button className={`side-link ${forYouOnly ? "active" : ""}`} onClick={() => openTab("forYou")}><Sparkles size={19} /><span>برای تو</span></button>
            <button className={`side-link ${savedOnly ? "active" : ""}`} onClick={() => openTab("saved")}><Bookmark size={19} /><span>ذخیره‌شده‌ها</span><span className="menu-count">{formatPrice(savedIds.size)}</span></button>
          </div>
          {!forYouOnly && <>
          <div className="sidebar-rule" />
          <div className="sidebar-title">دسته‌بندی‌ها</div>
          {categories.slice(1).map((item, i) => <button key={item} className="category-side" onClick={() => selectCategory(item)}><span className={`category-emoji category-emoji-${i}`}>{["▣", "◈", "⌂", "✿", "◇"][i]}</span>{item}<ArrowLeft size={14} /></button>)}
          <div className="sidebar-tip"><Sparkles size={17} /><strong>چیزهای خوب، راحت پیدا می‌شن.</strong><span>فیدت رو با بودجه‌ات هماهنگ کن.</span></div>
          <div className="sidebar-footer">© دیجی‌اسکرول ۱۴۰۴ <span>یک تجربهٔ مستقل برای کشف محصول</span></div>
          </>}
        </aside>

        <section className="feed-column">
          {!forYouOnly && <div className="welcome-banner">
            <div className="welcome-shape shape-one" /><div className="welcome-shape shape-two" />
            <div className="welcome-content"><span className="eyebrow"><Sparkles size={14} /> محصول خوب، خودش پیدات می‌کنه</span><h1>اسکرول کن، <em>کشف کن.</em></h1><p>چیزهایی که دوست داری، با قیمتی که می‌خوای.</p></div>
            <div className="banner-art"><div className="banner-sparkle">✳</div><div className="banner-card banner-card-back"/><div className="banner-card banner-card-front"><span>٪</span></div><div className="banner-orbit"/></div>
          </div>}

          <div className="feed-toolbar">
            <div className="feed-title"><div><span className="live-dot"/><h2>{forYouOnly ? "پیشنهادهای مخصوص تو" : savedOnly ? "ذخیره‌شده‌ها" : query ? `نتایج «${query}»` : dealsOnly ? "تخفیف‌های داغ" : "پیشنهادهای امروز"}</h2></div><p>{forYouOnly ? "ترکیبی از علاقه‌ها و اولویت‌هایی که انتخاب کردی" : savedOnly ? "محصولاتی که برای بعد نگه داشتی" : "محصولاتی که ارزش دیدن دارن"}</p></div>
            {!savedOnly && !forYouOnly && <button className="mobile-filter-toggle" onClick={openMobileFilters}><SlidersHorizontal size={16} /> فیلتر و مرتب‌سازی</button>}
            {!savedOnly && !forYouOnly && <div className="sort-control"><button className="sort-button" aria-expanded={sortMenuOpen} onClick={() => setSortMenuOpen((value) => !value)}><ArrowDownUp size={15} /> {sortLabel} <ChevronDown size={14} /></button>{sortMenuOpen && <div className="sort-menu">{sortOptions.map((option) => <button key={option.value} className={sortBy === option.value ? "selected" : ""} onClick={() => { setSortMenuOpen(false); refreshFeed(() => setSortBy(option.value)); }}>{option.label}</button>)}</div>}</div>}
          </div>

          {!savedOnly && !forYouOnly && <div className="category-tabs" role="tablist" aria-label="دسته‌های محصولات">
            {categories.map((item) => <button role="tab" aria-selected={category === item} key={item} className={category === item ? "selected" : ""} onClick={() => selectCategory(item)}>{item}</button>)}
            <button className={`deal-tab ${dealsOnly ? "selected" : ""}`} onClick={() => refreshFeed(() => { const next = !dealsOnly; setDealsOnly(next); setSortBy(next ? "biggest_discount" : "popular"); setActiveTab("home"); setCategory("همه"); setQuery(""); updateSearchDraft(""); })}><Tag size={14} /> تخفیف‌دارها</button>
          </div>}

          {!savedOnly && !forYouOnly && <section className="price-filter" aria-label="فیلتر بازه قیمت">
            <div className="filter-heading"><div className="filter-icon"><SlidersHorizontal size={17} /></div><div><strong>محدودهٔ قیمت</strong><span>محصولات رو با بودجه‌ات هماهنگ کن</span></div><button onClick={() => { setDraftMin(0); setDraftMax(priceCeiling); refreshFeed(() => { setMinPrice(0); setMaxPrice(priceCeiling); }); }} className="reset-button">پاک کردن</button></div>
            <div className="price-inputs"><label><span>از</span><input inputMode="numeric" value={draftMin ? formatPrice(draftMin) : "۰"} onChange={(e) => setDraftMin(parsePrice(e.target.value))} /><small>تومان</small></label><span className="range-divider">تا</span><label><span>تا</span><input inputMode="numeric" value={formatPrice(draftMax)} onChange={(e) => setDraftMax(Math.min(priceCeiling, parsePrice(e.target.value)))} /><small>تومان</small></label><button onClick={applyPrice} className="apply-filter">اعمال فیلتر <Check size={15} /></button></div>
            <div className="range-wrap"><input aria-label="حداقل قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMin} onChange={(e) => setDraftMin(Math.min(Number(e.target.value), draftMax))} /><input aria-label="حداکثر قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMax} onChange={(e) => setDraftMax(Math.max(Number(e.target.value), draftMin))} /></div>
            <div className="range-labels"><span>۰ تومان</span><span>{formatPrice(priceCeiling)} تومان</span></div>
            <div className="active-filter"><span className="filter-check"><Check size={11} /></span>نمایش محصولات در بازهٔ <b>{priceLabel}</b></div>
          </section>}

          <div className="feed-list">
            {visibleProducts.map((product, index) => {
              const id = String(product.id);
              return <ProductCard key={id} product={product} index={index} saved={savedIds.has(id)} liked={likedIds.has(id)} onSave={() => toggleSaved(product)} onLike={() => toggleLiked(product)} onProductClick={() => recordProductClick(product)} onDismiss={forYouOnly ? () => dismissProduct(product) : undefined} personalized={forYouOnly} />;
            })}
            {!savedOnly && loading && <div className="loading-state"><span className="spinner" />{forYouOnly ? "داریم پیشنهادهای مناسب تو رو پیدا می‌کنیم…" : "داریم پیشنهادهای تازه رو پیدا می‌کنیم…"}</div>}
            {!savedOnly && !loading && error && <div className="empty-state"><div className="empty-icon"><CircleHelp size={24} /></div><h3>فعلاً نتونستیم محصولات رو بگیریم</h3><p>{error}</p><button onClick={() => { setHasMore(true); setRetryCount((value) => value + 1); }}>تلاش دوباره</button></div>}
            {!loading && !error && visibleProducts.length === 0 && <div className="empty-state"><div className="empty-icon"><Search size={24} /></div><h3>{savedOnly ? "هنوز محصولی ذخیره نکردی" : forYouOnly ? "فعلاً پیشنهاد تازه‌ای برایت پیدا نشد" : "توی این بازه محصولی پیدا نشد"}</h3><p>{savedOnly ? "برای نگه‌داشتن محصول، روی آیکن ذخیره در کارت بزن." : forYouOnly ? "کمی بعد دوباره سر بزن؛ پیشنهادهای تازه به فیدت اضافه می‌شن." : "محدودهٔ قیمت رو کمی بازتر کن یا دستهٔ دیگه‌ای رو ببین."}</p>{!savedOnly && !forYouOnly && <button onClick={() => { setDraftMin(0); setDraftMax(priceCeiling); refreshFeed(() => { setMinPrice(0); setMaxPrice(priceCeiling); }); }}>نمایش همهٔ قیمت‌ها</button>}</div>}
            {!savedOnly && <div ref={sentinel} className="feed-sentinel" />}
            {!savedOnly && !loading && visibleProducts.length > 0 && !hasMore && <div className="end-message">همهٔ پیشنهادهای این صفحه رو دیدی <span>✦</span></div>}
          </div>
        </section>

        {!forYouOnly && <aside className="right-sidebar">
          <div className="right-card budget-card"><div className="right-card-heading"><span className="budget-icon"><SlidersHorizontal size={16} /></span><div><strong>بودجهٔ تو</strong><small>فیدت رو شخصی‌سازی کن</small></div><span className="dots" aria-hidden="true">•••</span></div><div className="budget-copy">هر چیزی که می‌بینی،<br /><b>داخل محدودهٔ انتخاب توئه.</b></div><div className="budget-current"><span>بازهٔ فعلی</span><strong>{priceLabel}</strong></div><button className="edit-budget" onClick={() => document.querySelector(".price-filter")?.scrollIntoView({ behavior: "smooth", block: "center" })}>تغییر محدوده <ArrowLeft size={15} /></button></div>
          <div className="right-card discovery-card"><div className="right-card-heading"><span className="discovery-icon"><Sparkles size={16} /></span><div><strong>برای جست‌وجو</strong><small>چند ایده برای شروع</small></div></div><button className="trend-row" onClick={() => selectSuggestedQuery("هدفون بی سیم")}><span className="trend-number">۰۱</span><span><b>هدفون‌های بی‌سیم</b><small>محصولات صوتی و جانبی</small></span><ArrowLeft size={15} /></button><button className="trend-row" onClick={() => selectSuggestedQuery("چراغ خواب")}><span className="trend-number">۰۲</span><span><b>وسایل دکور مینیمال</b><small>برای خانه و اتاق</small></span><ArrowLeft size={15} /></button><button className="trend-row" onClick={() => selectSuggestedQuery("ماگ")}><span className="trend-number">۰۳</span><span><b>ماگ‌های خاص</b><small>لوازم روزمره و هدیه</small></span><ArrowLeft size={15} /></button></div>
          <div className="right-note"><span>✳</span><p>قیمت‌ها از دیجی‌کالا دریافت می‌شن و ممکنه تغییر کنن.</p><a href="https://www.digikala.com/" target="_blank" rel="noreferrer">دربارهٔ فید <ArrowLeft size={13} /></a></div>
        </aside>}
      </div>
      <nav className="mobile-nav" aria-label="منوی اصلی موبایل">
        <button className={activeTab === "home" ? "active" : ""} aria-current={activeTab === "home" ? "page" : undefined} onClick={() => openTab("home")}><Home size={20} /><span>خانه</span></button>
        <button className={forYouOnly ? "active" : ""} aria-current={forYouOnly ? "page" : undefined} onClick={() => openTab("forYou")}><Sparkles size={20} /><span>برای تو</span></button>
        <button className={savedOnly ? "active" : ""} aria-current={savedOnly ? "page" : undefined} onClick={() => openTab("saved")}><Bookmark size={20} /><span>ذخیره‌ها</span>{savedIds.size > 0 && <b className="mobile-nav-count">{formatPrice(savedIds.size)}</b>}</button>
      </nav>
      {mobileFiltersOpen && !forYouOnly && !savedOnly && <div className="filter-sheet-backdrop" onClick={() => setMobileFiltersOpen(false)}>
        <section className="filter-sheet" role="dialog" aria-modal="true" aria-labelledby="filter-sheet-title" onClick={(event) => event.stopPropagation()}>
          <div className="filter-sheet-heading"><div><span>فیدت رو دقیق‌تر کن</span><h2 id="filter-sheet-title">فیلتر و مرتب‌سازی</h2></div><button aria-label="بستن فیلترها" onClick={() => setMobileFiltersOpen(false)}><X size={20} /></button></div>
          <div className="filter-sheet-section"><strong>دسته‌بندی</strong><div className="filter-sheet-options category-options">{categories.map((item) => <button key={item} className={draftCategory === item ? "selected" : ""} onClick={() => setDraftCategory(item)}>{item}</button>)}</div></div>
          <div className="filter-sheet-section"><div className="sheet-section-title"><strong>محدودهٔ قیمت</strong><button onClick={() => { setDraftMin(0); setDraftMax(priceCeiling); }}>پاک کردن</button></div><div className="price-inputs"><label><span>از</span><input inputMode="numeric" value={draftMin ? formatPrice(draftMin) : "۰"} onChange={(e) => setDraftMin(parsePrice(e.target.value))} /><small>تومان</small></label><span className="range-divider">تا</span><label><span>تا</span><input inputMode="numeric" value={formatPrice(draftMax)} onChange={(e) => setDraftMax(Math.min(priceCeiling, parsePrice(e.target.value)))} /><small>تومان</small></label></div><div className="range-wrap"><input aria-label="حداقل قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMin} onChange={(e) => setDraftMin(Math.min(Number(e.target.value), draftMax))} /><input aria-label="حداکثر قیمت" type="range" min="0" max={priceCeiling} step="500000" value={draftMax} onChange={(e) => setDraftMax(Math.max(Number(e.target.value), draftMin))} /></div><div className="range-labels"><span>۰ تومان</span><span>{formatPrice(priceCeiling)} تومان</span></div></div>
          <div className="filter-sheet-section"><strong>مرتب‌سازی</strong><div className="filter-sheet-options sort-options">{sortOptions.map((option) => <button key={option.value} className={draftSortBy === option.value ? "selected" : ""} onClick={() => setDraftSortBy(option.value)}>{option.label}</button>)}</div></div>
          <div className="filter-sheet-actions"><button onClick={() => setMobileFiltersOpen(false)} className="cancel-filters">لغو</button><button onClick={applyMobileFilters} className="apply-filter">نمایش محصولات <Check size={15} /></button></div>
        </section>
      </div>}
      {profileEditorOpen && profile && <div className="profile-editor-overlay"><OnboardingWizard onComplete={updateProfile} initialDraft={{ step: 0, interests: profile.interests, minPrice: profile.minPrice, maxPrice: profile.maxPrice, priority: profile.priority }} isEditing onClose={() => setProfileEditorOpen(false)} /></div>}
    </main>
  );
}
