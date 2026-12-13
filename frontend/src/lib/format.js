/**
 * Currency, date and initials formatting shared by the marketing site and the
 * owner/admin panels. Kept in `lib/` so component files stay component-only
 * (React Fast Refresh requirement).
 */

export function formatMoney(value, currency = "USD", maximumFractionDigits = 0) {
  const code = /^[A-Z]{3}$/.test(currency || "") ? currency : "USD";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: code,
    maximumFractionDigits,
  }).format(Number(value || 0));
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

export function initials(name, email) {
  return (name || email || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
