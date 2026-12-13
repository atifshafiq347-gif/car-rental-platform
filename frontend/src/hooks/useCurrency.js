import { useSiteSettings } from "./useSiteSettings";

/**
 * The platform display currency configured by the admin. Falls back to USD
 * while settings load (or if the public settings endpoint is unavailable).
 */
export function useCurrency() {
  const { settings } = useSiteSettings();
  return settings.currency || "USD";
}

export default useCurrency;
