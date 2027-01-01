// Days are local YYYY-MM-DD strings and months YYYY-MM: they sort and compare
// as plain text and never drift across time zones.
const pad = (n: number) => String(n).padStart(2, "0");

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const today = () => toISO(new Date());
export const monthOf = (iso: string) => iso.slice(0, 7);

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return toISO(new Date(y!, m! - 1, d! + n, 12));
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTHS_LONG = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
export const monthShort = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1] ?? "";
export const monthLong = (month: string) =>
  `${MONTHS_LONG[Number(month.slice(5, 7)) - 1] ?? ""} de ${month.slice(0, 4)}`;

/** 2026-12 -> dezembro */
export const monthName = (month: string) => MONTHS_LONG[Number(month.slice(5, 7)) - 1] ?? "";
export function addMonths(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}
/** 2026-12-05 -> 5 de dez */
export const dayShort = (iso: string) => `${Number(iso.slice(8, 10))} de ${monthShort(iso)}`;

/** 2026-12-15 -> 15/12/2026 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Accepts 15/12/2026, 15/12/26 and 15/12; undefined when it is not a date. */
export function parseDate(text: string, now = today()): string | undefined {
  const m = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?$/.exec(text.trim());
  if (!m) return undefined;
  const year = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number(now.slice(0, 4));
  const date = new Date(year, Number(m[2]) - 1, Number(m[1]), 12);
  const ok = date.getMonth() === Number(m[2]) - 1 && date.getDate() === Number(m[1]);
  return ok && year >= 1900 ? toISO(date) : undefined;
}
