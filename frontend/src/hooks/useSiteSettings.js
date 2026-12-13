import { useEffect, useState } from "react";
import supportService from "../services/supportService";

export const DEFAULT_SITE_SETTINGS = {
  siteName: "DriveEasy",
  supportEmail: "support@driveeasy.local",
  supportPhone: "+92 300 0000000",
  supportAddress: "Lahore, Pakistan",
  currency: "USD",
};

/**
 * Shared site settings (site name, support contact details and display
 * currency). Admins edit them from Admin → Reports & settings, and every
 * customer / owner surface reads through this hook so the change is reflected
 * everywhere at once.
 */
export function useSiteSettings() {
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supportService
      .getSettings()
      .then((data) => {
        if (!active) return;
        const next = data?.settings;
        if (next) setSettings({ ...DEFAULT_SITE_SETTINGS, ...next });
      })
      .catch(() => {
        /* keep defaults */
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { settings, loading };
}

export default useSiteSettings;
