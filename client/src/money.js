// "12.5" → 1250, "12.34" → 1234, anything else → null.
// Reads the digits as text instead of doing Math.round(12.34 * 100), because
// decimals in JavaScript aren't exact (19.99 * 100 is 1998.9999999999998).
export function toCents(text) {
  const match = String(text).trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
}

// 1250 → "12.50" (for filling an input)
export function centsToInput(cents) {
  return (cents / 100).toFixed(2);
}

// 1250 → "$12.50" (or the trip currency's symbol)
export function formatMoney(cents, currency = "USD") {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
}

// Today as "2027-01-05" in local time (toISOString() would use UTC and can be off by a day)
export function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
