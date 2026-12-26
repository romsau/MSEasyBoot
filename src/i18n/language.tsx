import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { german } from "./de";
import { english } from "./en";
import { spanish } from "./es";
import { french, type Translations } from "./fr";
import { italian } from "./it";
import { japanese } from "./ja";
import { korean } from "./ko";
import { dutch } from "./nl";
import { polish } from "./pl";
import { portuguese } from "./pt";
import { russian } from "./ru";
import { turkish } from "./tr";
import { chinese } from "./zh";

export const TEXTS = {
  en: english,
  fr: french,
  de: german,
  es: spanish,
  it: italian,
  pt: portuguese,
  nl: dutch,
  pl: polish,
  ru: russian,
  tr: turkish,
  ja: japanese,
  zh: chinese,
  ko: korean,
} satisfies Record<string, Translations>;
export type Language = keyof typeof TEXTS;
export const LANGUAGES = Object.keys(TEXTS) as Language[];

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  fr: "Français",
  de: "Deutsch",
  es: "Español",
  it: "Italiano",
  pt: "Português",
  nl: "Nederlands",
  pl: "Polski",
  ru: "Русский",
  tr: "Türkçe",
  ja: "日本語",
  zh: "简体中文",
  ko: "한국어",
};

export const LANGUAGE_CODES = Object.fromEntries(
  LANGUAGES.map((language) => [language, language.toUpperCase()]),
) as Record<Language, string>;

const LOCALES: Partial<Record<Language, string>> = { pt: "pt-BR", zh: "zh-Hans" };
const localeOf = (language: Language) => LOCALES[language] ?? language;

declare global {
  interface Window {
    __SYSTEM_LANGUAGE__?: string | null;
  }
}

const STORAGE_KEY = "mseasyboot.language";

const isKnownLanguage = (code: string | null | undefined) =>
  LANGUAGES.find((language) => language === code?.toLowerCase());

export function initialLanguage(saved: string | null, system: string): Language {
  return isKnownLanguage(saved) ?? isKnownLanguage(system.split(/[-_]/)[0]) ?? "en";
}

export function formatDate(day: string, language: Language): string {
  const date = new Date(day);
  if (Number.isNaN(date.getTime())) return "";
  return date
    .toLocaleDateString(localeOf(language), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .replaceAll(" de ", " ");
}

type LanguageValue = {
  language: Language;
  texts: Translations;
  chooseLanguage: (language: Language) => void;
};

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(() =>
    initialLanguage(
      localStorage.getItem(STORAGE_KEY),
      window.__SYSTEM_LANGUAGE__ ?? navigator.language,
    ),
  );

  useEffect(() => {
    document.documentElement.lang = localeOf(language);
  }, [language]);

  const value = useMemo<LanguageValue>(
    () => ({
      language,
      texts: TEXTS[language],
      chooseLanguage: (next) => {
        localStorage.setItem(STORAGE_KEY, next);
        setLanguage(next);
      },
    }),
    [language],
  );

  return <LanguageContext value={value}>{children}</LanguageContext>;
}

export function useLanguage(): LanguageValue {
  const value = use(LanguageContext);
  if (value === null) throw new Error("LanguageProvider manquant");
  return value;
}
