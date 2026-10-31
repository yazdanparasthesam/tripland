/** Convert a local calendar date to a stable YYYY-MM-DD string, without UTC shifts. */
export function toISODate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parse a stored Gregorian date at local noon for the Persian date picker. */
export function fromISODate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  return toISODate(date) === value ? date : null;
}

/** Count calendar days inclusively, independent of daylight-saving changes. */
export function tripDays(start, end) {
  if (!fromISODate(start) || !fromISODate(end) || end < start) return null;
  const utc = (value) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((utc(end) - utc(start)) / 86400000) + 1;
}

/** Format a stored Gregorian date as a Persian-calendar date for display. */
export function formatTripDate(value) {
  const date = fromISODate(value);
  return date ? new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" }).format(date) : "";
}
