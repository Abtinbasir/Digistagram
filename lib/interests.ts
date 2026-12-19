const interestData = [
  { id: "mobile", label: "موبایل و لوازم جانبی", query: "گوشی موبایل" },
  { id: "audio", label: "هدفون و صوت", query: "هدفون اسپیکر" },
  { id: "computing", label: "کامپیوتر و لپ‌تاپ", query: "لپ تاپ کامپیوتر", queries: ["لپ تاپ کامپیوتر", "کارت گرافیک", "مانیتور کامپیوتر"] },
  { id: "pc_components", label: "قطعات و اسمبل PC", query: "کارت گرافیک کامپیوتر", queries: ["کارت گرافیک", "پردازنده کامپیوتر", "مادربرد کامپیوتر", "کیس کامپیوتر"] },
  { id: "gaming", label: "بازی و گیمینگ", query: "کنسول بازی", queries: ["کنسول بازی", "موس گیمینگ", "کیبورد گیمینگ", "مانیتور گیمینگ", "صندلی گیمینگ", "دسته بازی"] },
  { id: "gaming_setup", label: "ستاپ و تجهیزات گیمینگ", query: "موس گیمینگ", queries: ["موس گیمینگ", "کیبورد گیمینگ", "مانیتور گیمینگ", "صندلی گیمینگ", "دسته بازی", "میز گیمینگ"] },
  { id: "home", label: "خانه و دکور", query: "دکور خانه" },
  { id: "kitchen", label: "آشپزخانه", query: "لوازم آشپزخانه" },
  { id: "skincare", label: "مراقبت پوست و مو", query: "مراقبت پوست مو" },
  { id: "beauty", label: "آرایش و زیبایی", query: "لوازم آرایشی" },
  { id: "fashion", label: "مد و پوشاک", query: "مد و پوشاک" },
  { id: "sports", label: "ورزش و سفر", query: "لوازم ورزشی سفر" },
  { id: "books", label: "کتاب و لوازم تحریر", query: "کتاب لوازم تحریر" },
  { id: "kids", label: "کودک و اسباب‌بازی", query: "اسباب بازی کودک" },
] as const;

export type InterestId = (typeof interestData)[number]["id"];
export type InterestOption = { id: InterestId; label: string; query: string; queries: readonly string[] };
export const interestOptions: readonly InterestOption[] = interestData.map((interest) => ({
  ...interest,
  queries: "queries" in interest ? interest.queries : [interest.query],
}));
export type FeedPriority = "discounts" | "popular" | "affordable";

export type UserProfile = {
  version: 1;
  completedAt: string;
  interests: InterestId[];
  minPrice: number;
  maxPrice: number;
  priority: FeedPriority;
};

export type OnboardingDraft = Pick<UserProfile, "interests" | "minPrice" | "maxPrice" | "priority"> & { step: 0 | 1 | 2 };

export const feedPriorities: Array<{ id: FeedPriority; label: string; description: string }> = [
  { id: "discounts", label: "تخفیف‌های جذاب", description: "پیشنهادهایی که قیمت‌شان پایین آمده" },
  { id: "popular", label: "محبوب بین خریدارها", description: "محصولاتی با امتیاز و نظر بیشتر" },
  { id: "affordable", label: "قیمت مناسب", description: "گزینه‌های اقتصادی‌تر در بودجهٔ تو" },
];

export const USER_PROFILE_KEY = "digistagram:user-profile:v1";
export const USER_SIGNALS_KEY = "digistagram:user-signals:v1";
export const USER_DRAFT_KEY = "digistagram:onboarding-draft:v1";
export const SEARCH_DRAFT_KEY = "digistagram:search-draft:v1";
