// The "discipline" part of the app: what it warns about and what it refuses.
import { addDays, monthOf } from "./dates.ts";
import { formatMoney } from "./money.ts";
import {
  getVolume,
  isOwned,
  progress,
  ranges,
  type AlertKind,
  type Collection,
  type Library,
  type Volume,
} from "./model.ts";
import { budgetFor, budgetLevel, purchases, spentInMonth } from "./spending.ts";

/** Long series in progress. Short works and the queue do not count. */
export function isOpen(lib: Library, c: Collection): boolean {
  if (c.short) return false;
  const p = progress(lib, c);
  if (p.missing.length === 0 && !c.ongoing) return false;
  return c.status === "ativa" || (c.status === "avaliacao" && p.owned > 0);
}
export const openCollections = (lib: Library) => lib.collections.filter((c) => isOpen(lib, c));

/** Collections whose first dated purchase happened in the last 60 days. */
export function recentlyOpened(lib: Library, today: string): Collection[] {
  const since = addDays(today, -60);
  return lib.collections.filter((c) => {
    if (c.short) return false;
    const owned = Object.values(lib.volumes[c.id] ?? {}).filter(isOwned);
    return owned.length > 0 && owned.every((v) => v.date !== undefined && v.date >= since);
  });
}

/** Rule 2: complete means every volume owned. Returns why not, if so. */
export function cannotConclude(lib: Library, c: Collection): string | undefined {
  const { missing } = progress(lib, c);
  if (c.ongoing) return "A coleção ainda está em publicação.";
  if (missing.length)
    return `Ainda ${missing.length === 1 ? "falta o volume" : "faltam os volumes"} ${ranges(missing)}.`;
  return undefined;
}

export interface Warning {
  kind: AlertKind;
  text: string;
  /** Blocks the action instead of only warning. */
  block?: boolean;
}

/** What to say before a purchase is recorded. */
export function purchaseWarnings(
  lib: Library,
  c: Collection,
  n: number,
  price: number,
  date: string,
): Warning[] {
  const out: Warning[] = [];
  const on = lib.prefs.alerts;
  const v = getVolume(lib, c.id, n);
  // Always on: this is the mistake the app exists to prevent.
  if (isOwned(v)) return [{ kind: "duplicada", text: `Você já possui ${c.title} ${n}.`, block: true }];
  if (v.gift && on.duplicada)
    out.push({ kind: "duplicada", text: "Este volume está marcado como presente a caminho." });
  if (v.skip) out.push({ kind: "pausada", text: "Você marcou este volume como “não comprar agora”." });
  if (on.pausada && c.status === "pausada")
    out.push({ kind: "pausada", text: "Essa coleção está pausada." });
  if (on.naoLido) {
    const { unread } = progress(lib, c);
    if (unread.length)
      out.push({
        kind: "naoLido",
        text: `Você ainda não leu ${unread.length === 1 ? "o volume" : "os volumes"} ${ranges(unread)} desta coleção.`,
      });
  }
  if (on.abertas && !c.short && !isOpen(lib, c) && progress(lib, c).owned === 0) {
    const open = openCollections(lib);
    if (open.length >= lib.prefs.maxOpen)
      out.push({
        kind: "abertas",
        text: `Seria mais uma série aberta. Você já tem ${open.length}: ${open.map((o) => o.title).join(", ")}.`,
      });
  }
  if (on.orcamento) {
    const month = monthOf(date);
    const limit = budgetFor(lib, month);
    const after = spentInMonth(purchases(lib), month) + price;
    const level = budgetLevel(after, limit);
    if (level === "passou")
      out.push({ kind: "orcamento", text: `Passa do orçamento do mês em ${formatMoney(after - limit)}.` });
    else if (level === "quase")
      out.push({ kind: "orcamento", text: `Orçamento do mês quase no limite: sobram ${formatMoney(limit - after)}.` });
  }
  return out;
}

/** Standing notices for the home screen. */
export function libraryAlerts(lib: Library, today: string): Warning[] {
  const out: Warning[] = [];
  const on = lib.prefs.alerts;
  if (on.orcamento) {
    const month = monthOf(today);
    const limit = budgetFor(lib, month);
    const spent = spentInMonth(purchases(lib), month);
    const level = budgetLevel(spent, limit);
    if (level === "passou")
      out.push({ kind: "orcamento", text: `O orçamento do mês passou em ${formatMoney(spent - limit)}.` });
    else if (level === "quase")
      out.push({ kind: "orcamento", text: `Orçamento do mês quase no limite: sobram ${formatMoney(limit - spent)}.` });
  }
  if (on.abertas) {
    const open = openCollections(lib);
    if (open.length > lib.prefs.maxOpen)
      out.push({
        kind: "abertas",
        text: `${open.length} séries abertas, seu limite é ${lib.prefs.maxOpen}: ${open.map((c) => c.title).join(", ")}.`,
      });
    const recent = recentlyOpened(lib, today);
    if (recent.length >= 3)
      out.push({ kind: "abertas", text: `Você já abriu ${recent.length} coleções novas nos últimos 60 dias.` });
  }
  return out;
}

/** Notes for the collection form: one principal, one secondary. */
export function priorityNote(lib: Library, draft: Collection): string | undefined {
  if (draft.status !== "ativa" || draft.short || draft.priority === "baixa") return undefined;
  const other = lib.collections.find(
    (c) => c.id !== draft.id && c.status === "ativa" && !c.short && c.priority === draft.priority,
  );
  if (!other) return undefined;
  const name = draft.priority === "principal" ? "principal" : "secundária";
  return `${other.title} já é a sua coleção ${name} ativa. A ideia é manter uma só.`;
}

/** Keeps a volume consistent without ever inferring "recebido". */
export function normalizeVolume(v: Volume): Volume {
  const out = { ...v };
  if (isOwned(out)) {
    out.wanted = false;
    out.skip = false;
  } else {
    out.lent = false;
  }
  if (out.read) out.reading = false;
  if (!out.lent) out.lentTo = "";
  return out;
}

/** Missing volumes by collection, in library order. */
export function shoppingList(
  lib: Library,
  opts: { paused: boolean; future: boolean; skipped: boolean },
): { collection: Collection; items: Volume[] }[] {
  return lib.collections
    .filter(
      (c) =>
        c.status !== "concluida" &&
        (opts.paused || c.status !== "pausada") &&
        (opts.future || c.status !== "futura"),
    )
    .map((collection) => ({
      collection,
      items: progress(lib, collection)
        .missing.map((n) => getVolume(lib, collection.id, n))
        .filter((v) => opts.skipped || !v.skip),
    }))
    .filter((g) => g.items.length > 0);
}
