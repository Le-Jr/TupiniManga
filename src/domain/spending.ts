import { monthOf } from "./dates.ts";
import { isOwned, progress, type Collection, type CollectionType, type Library, type Volume } from "./model.ts";

export type Category = CollectionType | "extras";
export const categoryLabel: Record<Category, string> = {
  manga: "Mangás",
  hq: "HQs",
  livro: "Livros",
  extras: "Extras",
};

export interface Spend {
  id: string;
  label: string;
  category: Category;
  price: number;
  date?: string;
  place: string;
  collectionId?: string;
  volume?: Volume;
  impulse: boolean;
}

/** Every purchase, newest first; undated ones last. Gifts cost nothing. */
export function purchases(lib: Library): Spend[] {
  const out: Spend[] = [];
  for (const c of lib.collections)
    for (const v of Object.values(lib.volumes[c.id] ?? {}))
      if (v.purchased)
        out.push({
          id: v.id,
          label: `${c.title} ${v.number}`,
          category: c.type,
          price: v.price ?? 0,
          date: v.date,
          place: v.place,
          collectionId: c.id,
          volume: v,
          impulse: v.impulse,
        });
  for (const e of lib.expenses)
    out.push({
      id: e.id,
      label: e.description,
      category: "extras",
      price: e.price,
      date: e.date,
      place: e.place,
      impulse: false,
    });
  return out.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

const sum = (list: Spend[]) => list.reduce((t, s) => t + s.price, 0);

export const spentInMonth = (list: Spend[], month: string) =>
  sum(list.filter((s) => s.date && monthOf(s.date) === month));
export const spentInYear = (list: Spend[], year: string) =>
  sum(list.filter((s) => s.date?.startsWith(year)));

export function byMonth(list: Spend[], year: string): { month: string; total: number }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`;
    return { month, total: spentInMonth(list, month) };
  });
}

/** The budget in force in a month: the latest one set up to that month. */
export function budgetFor(lib: Library, month: string): number {
  let best: { month: string; limit: number } | undefined;
  for (const b of lib.budgets)
    if (b.month <= month && (!best || b.month > best.month)) best = b;
  return best?.limit ?? 0;
}

export type BudgetLevel = "sem" | "ok" | "quase" | "passou";
export function budgetLevel(spent: number, limit: number): BudgetLevel {
  if (limit <= 0) return "sem";
  if (spent > limit) return "passou";
  return spent >= limit * 0.8 ? "quase" : "ok";
}

export interface CollectionCost {
  spent: number;
  /** Average of the volumes with a known price. */
  average?: number;
  /** Price used for the volumes still missing. */
  unit?: number;
  missing: number;
  /** Undefined when there is no price to base it on. */
  toComplete?: number;
}
export function collectionCost(lib: Library, c: Collection): CollectionCost {
  const prices = Object.values(lib.volumes[c.id] ?? {})
    .filter((v) => v.purchased && v.price !== undefined && v.price > 0)
    .map((v) => v.price!);
  const spent = prices.reduce((a, b) => a + b, 0);
  const average = prices.length ? Math.round(spent / prices.length) : undefined;
  const unit = c.estPrice ?? average;
  const missing = progress(lib, c).missing.length;
  return {
    spent,
    average,
    unit,
    missing,
    toComplete: missing === 0 ? 0 : unit === undefined ? undefined : unit * missing,
  };
}

export function averagePerVolume(lib: Library): number | undefined {
  const priced = purchases(lib).filter((s) => s.volume && isOwned(s.volume) && s.price > 0);
  return priced.length ? Math.round(sum(priced) / priced.length) : undefined;
}
