const interestData = [
  { id: "mobile", label: "موبایل و لوازم جانبی", query: "گوشی موبایل", queries: ["گوشی موبایل", "گوشی سامسونگ", "گوشی شیائومی", "قاب گوشی موبایل", "شارژر گوشی", "پاوربانک"] },
  { id: "audio", label: "هدفون و صوت", query: "هدفون بی سیم", queries: ["هدفون بی سیم", "اسپیکر بلوتوثی", "ایرپاد", "ساندبار", "میکروفون استودیویی"] },
  { id: "computing", label: "کامپیوتر و لپ‌تاپ", query: "لپ تاپ کامپیوتر", queries: ["لپ تاپ کامپیوتر", "کارت گرافیک", "مانیتور کامپیوتر"] },
  { id: "pc_components", label: "قطعات و اسمبل PC", query: "کارت گرافیک کامپیوتر", queries: ["کارت گرافیک", "پردازنده کامپیوتر", "مادربرد کامپیوتر", "کیس کامپیوتر"] },
  { id: "gaming", label: "بازی و گیمینگ", query: "کنسول بازی", queries: ["کنسول بازی", "موس گیمینگ", "کیبورد گیمینگ", "مانیتور گیمینگ", "صندلی گیمینگ", "دسته بازی"] },
  { id: "gaming_setup", label: "ستاپ و تجهیزات گیمینگ", query: "موس گیمینگ", queries: ["موس گیمینگ", "کیبورد گیمینگ", "مانیتور گیمینگ", "صندلی گیمینگ", "دسته بازی", "میز گیمینگ"] },
  { id: "home", label: "خانه و دکور", query: "دکور خانه", queries: ["دکور خانه", "چراغ خواب", "فرش", "مبلمان", "گلدان دکوراتیو"] },
  { id: "kitchen", label: "آشپزخانه", query: "لوازم آشپزخانه", queries: ["لوازم آشپزخانه", "اسپرسوساز", "سرخ کن", "سرویس قابلمه", "قهوه ساز"] },
  { id: "skincare", label: "مراقبت پوست و مو", query: "مراقبت پوست مو", queries: ["مراقبت پوست مو", "ضد آفتاب", "سرم پوست", "شامپو", "ماسک مو"] },
  { id: "beauty", label: "آرایش و زیبایی", query: "لوازم آرایشی", queries: ["لوازم آرایشی", "رژ لب", "ریمل", "کرم پودر", "عطر زنانه"] },
  { id: "fashion", label: "مد و پوشاک", query: "مد و پوشاک", queries: ["مد و پوشاک", "کفش زنانه", "کفش مردانه", "کیف زنانه", "ساعت مچی"] },
  { id: "sports", label: "ورزش و سفر", query: "لوازم ورزشی سفر", queries: ["لوازم ورزشی سفر", "دمبل", "کفش ورزشی", "کوله پشتی", "دوچرخه"] },
  { id: "books", label: "کتاب و لوازم تحریر", query: "کتاب لوازم تحریر", queries: ["کتاب", "رمان فارسی", "کتاب روانشناسی", "دفتر", "لوازم تحریر"] },
  { id: "kids", label: "کودک و اسباب‌بازی", query: "اسباب بازی کودک", queries: ["اسباب بازی کودک", "لگو اسباب بازی", "عروسک", "بازی فکری کودک", "کالسکه کودک"] },
] as const;

export type InterestId = (typeof interestData)[number]["id"];
export type InterestOption = { id: InterestId; label: string; query: string; queries: readonly string[] };
export const interestOptions: readonly InterestOption[] = interestData.map((interest) => ({
  ...interest,
  queries: interest.queries,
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
