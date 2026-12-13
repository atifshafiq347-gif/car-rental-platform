import { FiGlobe } from "react-icons/fi";
import { useI18n } from "../../context/I18nContext";

export default function LanguageSwitcher({ className = "", compact = false }) {
  const { language, setLanguage, locales, t } = useI18n();

  return (
    <label className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 ${className}`}>
      <FiGlobe size={13} aria-hidden="true" />
      <span className="sr-only">{t("language.label")}</span>
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value)}
        aria-label={t("language.label")}
        className={`bg-transparent text-[11px] font-bold outline-none ${compact ? "w-16" : "w-auto"}`}
      >
        {Object.entries(locales).map(([code, locale]) => (
          <option key={code} value={code}>
            {locale.label}
          </option>
        ))}
      </select>
    </label>
  );
}
