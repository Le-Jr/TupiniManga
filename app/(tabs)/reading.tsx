// The yearly reading list, month by month.
import React, { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { Bloom } from "../../src/components/Bloom";
import { Cover, lift } from "../../src/components/books";
import { HollowKanji } from "../../src/components/manga";
import { Button, Chip, Field, FieldRow, IconButton, MAX_WIDTH, Notice, Screen, Section, Sheet, Txt, Wrap, toast } from "../../src/components/ui";
import { YearShelf } from "../../src/components/YearShelf";
import { moveReadings, moveUpReading, saveGoal, saveReading } from "../../src/data/readingActions";
import { useLibrary } from "../../src/data/store";
import { addDays, addMonths, dayShort, formatDate, monthName, monthOf, toISO, today } from "../../src/domain/dates";
import type { Goal, Library, Reading } from "../../src/domain/model";
import {
  changeText,
  changesOf,
  leftBehind,
  listTitles,
  pace,
  readingArt,
  readingTitle,
  shelfLabel,
  shelfOf,
  tally,
  yearList,
  yearProgress,
  type Shelf,
  type Tally,
} from "../../src/domain/reading";
import { ReadingRow } from "../../src/features/ReadingRow";
import { ReadingSheet } from "../../src/features/ReadingSheet";
import { Strip } from "../../src/features/rows";
import { OLD_MONTHS } from "../../src/theme/months";
import { fonts, space, useTheme } from "../../src/theme/theme";

const capital = (s: string) => s.replace(/^./, (x) => x.toUpperCase());
const SHELVES: Shelf[] = ["books", "comics"];
const counted: Record<Shelf, (n: number) => string> = {
  books: (n) => (n === 1 ? "livro" : "livros"),
  comics: () => "mangás e HQs",
};

function summaryOf(tallies: Record<Shelf, Tally>, total: number): string {
  const goals = SHELVES.filter((s) => tallies[s].goal);
  if (goals.length)
    return goals.map((s) => `${tallies[s].read} de ${tallies[s].goal} ${counted[s](tallies[s].goal)}`).join(", ");
  if (!total) return "A estante do ano está vazia.";
  const read = tallies.books.read + tallies.comics.read;
  const ahead = tallies.books.ahead + tallies.comics.ahead;
  return `${read} ${read === 1 ? "lida" : "lidas"}, ${ahead} pela frente`;
}

export default function ReadingList() {
  const lib = useLibrary();
  const router = useRouter();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const now = today();
  const current = monthOf(now);
  const [month, setMonth] = useState(current);
  const [whole, setWhole] = useState(false);
  const [shelf, setShelf] = useState<Shelf>();
  const [opened, setOpened] = useState<string>();
  const [settingGoal, setSettingGoal] = useState(false);
  const [allChanges, setAllChanges] = useState(false);

  const year = month.slice(0, 4);
  const goal = lib.goals[year];
  const everything = yearList(lib.readings, year, now);
  const ofYear = [...everything.months.flatMap((m) => m.items), ...everything.someday];
  const tallies = { books: tally(ofYear, "books", goal), comics: tally(ofYear, "comics", goal) };
  const shown = shelf ? yearList(lib.readings.filter((r) => shelfOf(r.type) === shelf), year, now) : everything;
  const late = year === current.slice(0, 4) ? leftBehind(lib.readings, now) : [];
  const done = shown.months.flatMap((m) => m.items.filter((r) => r.status === "lida"));
  const changes = changesOf(lib, year);
  const reading = opened ? lib.readings.find((r) => r.id === opened) : undefined;

  const inner = Math.min(width, MAX_WIDTH) - space.lg * 2;
  const half = inner >= 640 ? Math.floor((inner - space.xxl) / 2) : undefined;

  const stamp = (r: Reading) => {
    // An older date is not thrown away by a stray tap.
    if (r.status === "lida" && r.finished !== now) return setOpened(r.id);
    const undo = r.status === "lida";
    saveReading({ ...r, status: undo ? "programada" : "lida", page: undo ? r.page : r.pages });
    toast(`${readingTitle(lib, r)} ${undo ? "voltou a ser programada" : "marcada como lida"}.`);
  };
  const rows = (items: Reading[]) => {
    const planned = items.filter((r) => r.status === "programada");
    return (
      <Wrap style={{ columnGap: space.xxl, rowGap: space.lg }}>
        {items.map((r) => (
          <ReadingRow
            key={r.id}
            lib={lib}
            r={r}
            width={half}
            onOpen={() => setOpened(r.id)}
            onStamp={() => stamp(r)}
            onUp={!shelf && planned.indexOf(r) > 0 ? () => moveUpReading(r.id, planned) : undefined}
          />
        ))}
      </Wrap>
    );
  };
  const plan = (when: string) => router.push({ pathname: "/plan", params: { when } });
  const selected = shown.months[Number(month.slice(5)) - 1]!;
  const filled = shown.months.filter((m) => m.items.length);

  return (
    <Screen
      hero={
        <YearShelf
          year={year}
          months={shown.months}
          selected={whole ? undefined : month}
          current={current}
          progress={yearProgress(SHELVES.map((s) => tallies[s]))}
          summary={summaryOf(tallies, ofYear.length)}
          onPick={(m) => {
            setMonth(m);
            setWhole(false);
          }}
          onYear={(by) => setMonth(addMonths(month, by * 12))}
        />
      }
    >
      <Strip>
        <Chip label="Tudo" selected={!shelf} onPress={() => setShelf(undefined)} />
        {SHELVES.map((s) => (
          <Chip key={s} label={shelfLabel[s]} selected={shelf === s} onPress={() => setShelf(shelf === s ? undefined : s)} />
        ))}
        <View style={{ width: 2, marginVertical: 6, backgroundColor: c.line }} />
        <Chip label="Ano todo" selected={whole} onPress={() => setWhole(!whole)} />
      </Strip>

      {late.length ? (
        <View style={{ gap: space.sm, marginTop: space.lg }}>
          <Notice text={`${late.length === 1 ? "Ficou" : "Ficaram"} para trás: ${listTitles(lib, late)}.`} />
          <Button
            title={`Trazer para ${monthName(current)}`}
            icon="arrow-redo-outline"
            style={{ alignSelf: "flex-start" }}
            onPress={() => {
              moveReadings(late, current);
              setMonth(current);
              toast(`${late.length === 1 ? "Leitura trazida" : `${late.length} leituras trazidas`} para ${monthName(current)}.`);
            }}
          />
        </View>
      ) : null}

      {whole ? (
        <View style={{ marginTop: space.lg, gap: space.md, alignItems: "flex-start" }}>
          <Button title="Programar leitura" kind="primary" icon="add" onPress={() => plan(month)} />
          {filled.length ? null : <Txt soft>Nada na lista de {year} ainda.</Txt>}
        </View>
      ) : (
        <MonthPage month={month} items={selected.items} now={current} onMonth={setMonth} onPlan={() => plan(month)}>
          {rows(selected.items)}
        </MonthPage>
      )}
      {whole
        ? filled.map((m) => (
            <Section key={m.month} title={capital(monthName(m.month))} action={<Txt small soft>{countText(m.items)}</Txt>}>
              {rows(m.items)}
            </Section>
          ))
        : null}

      {shown.someday.length ? <Section title="Ainda sem mês">{rows(shown.someday)}</Section> : null}

      <Section
        title={`Meta de ${year}`}
        action={goal ? <Button title="Mudar meta" kind="plain" onPress={() => setSettingGoal(true)} /> : undefined}
      >
        {goal?.books || goal?.comics ? (
          <Wrap style={{ columnGap: space.xxl, rowGap: space.lg }}>
            {SHELVES.map((s) => (
              <View key={s} style={{ width: half ?? "100%" }}>
                <Meter label={shelfLabel[s]} t={tallies[s]} year={year} now={now} />
              </View>
            ))}
          </Wrap>
        ) : (
          <View style={{ gap: space.md, alignItems: "flex-start" }}>
            <Txt soft>Livros e volumes contam separado, cada um com a sua meta. O sol lá em cima sobe conforme você lê.</Txt>
            {goal ? null : <Button title="Definir meta" onPress={() => setSettingGoal(true)} />}
          </View>
        )}
      </Section>

      {done.length ? (
        <Section title={`Lidas em ${year}`} action={<Txt small soft>{done.length}</Txt>}>
          <Strip>
            {done.map((r) => (
              <DoneTile key={r.id} lib={lib} r={r} onPress={() => setOpened(r.id)} />
            ))}
          </Strip>
        </Section>
      ) : null}

      <Section title="Alterações">
        {changes.length ? null : <Txt soft>O que entrar, mudar de mês ou sair da lista fica anotado aqui.</Txt>}
        <View style={{ gap: space.sm }}>
          {(allChanges ? changes : changes.slice(0, 6)).map((ch) => (
            <View key={ch.id} style={{ flexDirection: "row", gap: space.md }}>
              <Txt small soft style={{ width: 68, lineHeight: 22 }}>{dayName(toISO(new Date(ch.at)), now)}</Txt>
              <Txt style={{ flex: 1 }}>
                <Txt bold>{ch.title}</Txt> {changeText(ch)}
              </Txt>
            </View>
          ))}
        </View>
        {changes.length > 6 ? (
          <Button
            title={allChanges ? "Mostrar só as últimas" : `Mostrar as outras ${changes.length - 6}`}
            style={{ alignSelf: "flex-start" }}
            onPress={() => setAllChanges(!allChanges)}
          />
        ) : null}
      </Section>

      {reading ? <ReadingSheet key={reading.id} lib={lib} reading={reading} onClose={() => setOpened(undefined)} /> : null}
      {settingGoal ? <GoalSheet year={year} goal={goal} onClose={() => setSettingGoal(false)} /> : null}
    </Screen>
  );
}

function dayName(iso: string, now: string): string {
  if (iso === now) return "Hoje";
  if (iso === addDays(now, -1)) return "Ontem";
  return iso.slice(0, 4) === now.slice(0, 4) ? dayShort(iso) : formatDate(iso);
}

function countText(items: Reading[]): string {
  const read = items.filter((r) => r.status === "lida").length;
  const all = items.filter((r) => r.status !== "abandonada").length;
  return `${read} de ${all} ${all === 1 ? "lida" : "lidas"}`;
}

/** The month's own page, under its old Japanese name. */
function MonthPage({
  month,
  items,
  now,
  onMonth,
  onPlan,
  children,
}: {
  month: string;
  items: Reading[];
  /** YYYY-MM */
  now: string;
  onMonth: (month: string) => void;
  onPlan: () => void;
  children: React.ReactNode;
}) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const old = OLD_MONTHS[Number(month.slice(5)) - 1]!;
  const size = Math.min(104, (width * 0.46) / old.kanji.length);
  return (
    <View style={{ marginTop: space.xl, gap: space.lg }}>
      <View style={{ minHeight: 84, justifyContent: "center" }}>
        <View style={{ position: "absolute", right: 0, top: 0, bottom: 0, flexDirection: "row", alignItems: "center", pointerEvents: "none" }}>
          {old.kanji.map((k) => (
            <HollowKanji key={k} glyph={k} size={size} color={c.ghost} />
          ))}
        </View>
        <Text accessibilityRole="header" style={{ color: c.ink, fontFamily: fonts.display, fontSize: 40, lineHeight: 52 }}>
          {capital(monthName(month))}
        </Text>
        <Txt small soft>{old.name}, {old.meaning}</Txt>
        {items.length ? <Txt bold>{countText(items)}</Txt> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Button title="Programar leitura" kind="primary" icon="add" style={{ marginLeft: -5 }} onPress={onPlan} />
        <View style={{ flex: 1 }} />
        <IconButton icon="chevron-back" label="Mês anterior" onPress={() => onMonth(addMonths(month, -1))} />
        <IconButton icon="chevron-forward" label="Próximo mês" onPress={() => onMonth(addMonths(month, 1))} />
      </View>
      {items.length ? (
        children
      ) : (
        <Txt soft>
          {month < now
            ? `Nenhuma leitura em ${monthName(month)}. Leu algo naquele mês? Programe e marque “Já li”.`
            : `Nada programado para ${monthName(month)}. Escolha um mangá da estante ou qualquer livro.`}
        </Txt>
      )}
    </View>
  );
}

function DoneTile({ lib, r, onPress }: { lib: Library; r: Reading; onPress: () => void }) {
  const title = readingTitle(lib, r);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}${r.rating ? `, nota ${r.rating} de 5` : ""}`}
      onPress={onPress}
      style={(s) => [{ width: 104, gap: 6, paddingTop: 8 }, lift(s)]}
    >
      <Cover {...readingArt(lib, r)} title={title} width={104} />
      <Txt small bold numberOfLines={1}>{title}</Txt>
      {r.rating ? <Bloom petals={r.rating} size={24} /> : null}
    </Pressable>
  );
}

/** What was read over what is on the list, up to the goal. */
function Meter({ label, t, year, now }: { label: string; t: Tally; year: string; now: string }) {
  const { c } = useTheme();
  const max = Math.max(t.goal || t.read + t.ahead, 1);
  const share = (n: number) => `${Math.min(1, n / max) * 100}%` as const;
  const ahead = pace(t, year, now);
  const open = t.goal - t.read - t.ahead;
  const thisYear = now.slice(0, 4);
  const notes = !t.goal
    ? [`Sem meta. ${t.read + t.ahead} na lista.`]
    : t.read >= t.goal
      ? ["Meta cumprida."]
      : year < thisYear
        ? [`Faltaram ${t.goal - t.read}.`]
        : [
            year > thisYear ? "" : ahead === 0 ? "No ritmo." : ahead > 0 ? `${ahead} à frente do ritmo.` : `${-ahead} atrás do ritmo.`,
            open > 0 ? `Falta programar ${open}.` : "",
          ];
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Txt bold>{label}</Txt>
        <Txt style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 28 }}>{t.goal ? `${t.read} de ${t.goal}` : t.read}</Txt>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max, now: t.read }}
        style={{ height: 14, backgroundColor: c.inset, overflow: "hidden", transform: [{ skewX: "-20deg" }], marginHorizontal: 2 }}
      >
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: share(t.read + t.ahead), backgroundColor: c.ghost }} />
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: share(t.read), backgroundColor: c.fill }} />
      </View>
      <Txt small soft>{notes.filter(Boolean).join(" ")}</Txt>
    </View>
  );
}

function GoalSheet({ year, goal, onClose }: { year: string; goal?: Goal; onClose: () => void }) {
  const [books, setBooks] = useState(goal?.books ? String(goal.books) : "");
  const [comics, setComics] = useState(goal?.comics ? String(goal.comics) : "");
  const number = (text: string) => (/^\d{0,3}$/.test(text.trim()) ? Number(text) : undefined);
  const b = number(books);
  const m = number(comics);
  const bad = (n: number | undefined) => (n === undefined ? "Use um número de 0 a 999" : undefined);
  return (
    <Sheet
      visible
      onClose={onClose}
      title={`Meta de ${year}`}
      footer={
        <Button
          title="Salvar"
          kind="primary"
          disabled={b === undefined || m === undefined}
          onPress={() => {
            saveGoal(year, { books: b!, comics: m! });
            onClose();
          }}
        />
      }
    >
      <FieldRow>
        <Field label="Livros" value={books} onChangeText={setBooks} keyboardType="number-pad" maxLength={3} autoFocus error={bad(b)} />
        <Field label="Volumes de mangá e HQ" value={comics} onChangeText={setComics} keyboardType="number-pad" maxLength={3} error={bad(m)} />
      </FieldRow>
      <Txt small soft>Deixe vazio o que não tiver meta.</Txt>
    </Sheet>
  );
}
