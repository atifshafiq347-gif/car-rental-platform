/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LOCALES, messages } from "../i18n/messages";

const I18nContext = createContext(null);
const STORAGE_KEY = "driveeasy-language";

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    if (typeof window === "undefined") return "en";
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved && LOCALES[saved] ? saved : "en";
  });

  useEffect(() => {
    const locale = LOCALES[language] || LOCALES.en;
    document.documentElement.lang = language;
    document.documentElement.dir = locale.dir;
    window.localStorage.setItem(STORAGE_KEY, language);
  }, [language]);

  const t = useCallback(
    (key, vars) => {
      const template = messages[language]?.[key] ?? messages.en[key] ?? key;
      if (!vars) return template;
      return template.replace(/\{(\w+)\}/g, (match, name) =>
        vars[name] === undefined ? match : String(vars[name])
      );
    },
    [language]
  );

  // Natural-language keys: shared components receive English copy as props.
  // When that exact copy exists in the catalog it is translated too, so a
  // panel header needs no per-page wiring.
  const englishIndex = useMemo(() => {
    const index = new Map();
    for (const [key, value] of Object.entries(messages.en)) {
      if (typeof value === "string" && !index.has(value)) index.set(value, key);
    }
    return index;
  }, []);

  const tText = useCallback(
    (text) => {
      if (typeof text !== "string" || !text) return text;
      const key = englishIndex.get(text);
      return key ? t(key) : text;
    },
    [englishIndex, t]
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      tText,
      dir: LOCALES[language]?.dir || "ltr",
      locales: LOCALES,
    }),
    [language, t, tText]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside an I18nProvider.");
  return context;
}
