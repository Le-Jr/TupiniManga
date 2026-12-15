// Money is kept in whole cents.
export function formatMoney(cents: number): string {
  const abs = Math.abs(Math.round(cents));
  const int = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, ".");
  return `${cents < 0 ? "-" : ""}R$ ${int},${String(abs % 100).padStart(2, "0")}`;
}

/** "29,90" for an input field. */
export const moneyInput = (cents: number | undefined) =>
  cents === undefined ? "" : (cents / 100).toFixed(2).replace(".", ",");

/** Accepts 29,90 · 29.90 · 1.299,90 · R$ 30. Undefined when unreadable. */
export function parseMoney(text: string): number | undefined {
  let s = text.replace(/[R$\s]/gi, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return undefined;
  return Math.round(Number(s) * 100);
}
