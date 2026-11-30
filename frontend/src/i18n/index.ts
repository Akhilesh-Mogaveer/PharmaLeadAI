import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en/translation.json';

/**
 * PharmaLead AI internationalisation.
 * - Resources live in src/locales/<code>/translation.json, separate from components.
 * - English is bundled as the fallback; other languages are code-split and loaded on demand.
 * - The chosen language is stored per browser and restored before the first render.
 * - Missing keys fall back to English.
 */
export const SUPPORTED_LANGUAGES = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil' },
  { code: 'te', native: 'తెలుగు', english: 'Telugu' },
  { code: 'ml', native: 'മലയാളം', english: 'Malayalam' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

const STORAGE_KEY = 'pl_language';
const codes = SUPPORTED_LANGUAGES.map((l) => l.code) as string[];

const loaders: Record<Exclude<LanguageCode, 'en'>, () => Promise<{ default: Record<string, unknown> }>> = {
  kn: () => import('@/locales/kn/translation.json'),
  hi: () => import('@/locales/hi/translation.json'),
  ta: () => import('@/locales/ta/translation.json'),
  te: () => import('@/locales/te/translation.json'),
  ml: () => import('@/locales/ml/translation.json'),
};

function readStoredLanguage(): LanguageCode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v && codes.includes(v)) return v as LanguageCode;
  } catch {
    /* storage unavailable */
  }
  return 'en';
}

async function ensureLoaded(lng: string) {
  if (lng === 'en' || i18n.hasResourceBundle(lng, 'translation')) return;
  const load = loaders[lng as keyof typeof loaders];
  if (!load) return;
  const mod = await load();
  i18n.addResourceBundle(lng, 'translation', mod.default, true, true);
}

/** Switch the UI language in place (no reload). Falls back to English if a bundle fails to load. */
export async function changeLanguage(lng: string) {
  const target = codes.includes(lng) ? lng : 'en';
  try {
    await ensureLoaded(target);
    await i18n.changeLanguage(target);
  } catch {
    await i18n.changeLanguage('en');
  }
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: codes,
  interpolation: { escapeValue: false },
  returnNull: false,
});

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lng;
  try {
    localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    /* storage unavailable — language stays for this session only */
  }
});

/** Resolves once the saved language is loaded, so the first render is already in that language. */
export const i18nReady: Promise<void> = changeLanguage(readStoredLanguage());

/** Locale string for Intl formatting (dates, numbers) — Indian English for 'en'. */
export const intlLocale = (lng: string) => (lng === 'en' ? 'en-IN' : `${lng}-IN`);

export default i18n;

/**
 * Non-hook translation helper used by extracted UI strings (auto.* keys).
 * Pages re-mount when the language changes (see AppShell), so these values stay current.
 */
export const tx = (key: string, options?: Record<string, unknown>): string => i18n.t(key, options) as string;
