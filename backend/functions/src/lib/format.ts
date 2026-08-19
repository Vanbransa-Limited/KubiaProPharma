/** Format integer minor units (cents) as a KES money string, e.g. 123456 -> "KSh 1,234.56". */
export function formatKsh(cents: number): string {
  const value = (Number(cents || 0) / 100).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `KSh ${value}`;
}

/** Format a minor-unit amount with an explicit currency. */
export function formatCurrency(amount: number, currency: string): string {
  const value = (Number(amount || 0) / 100).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency && currency.toLowerCase() === "kes"
    ? `KSh ${value}`
    : `${(currency || "").toUpperCase()} ${value}`;
}

/** Strip CR/LF so caller-supplied text cannot inject email headers. */
export function stripHeaderInjection(value: string): string {
  return String(value ?? "").replace(/[\r\n]+/g, " ").trim();
}

/** Minimal HTML escaping for values interpolated into email templates. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
