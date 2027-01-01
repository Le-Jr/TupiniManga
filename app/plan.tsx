// Puts something on the yearly reading list: a volume from the library, a book
// from the catalogue or one typed by hand.
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Cover } from "../src/components/books";
import { Button, Chip, Field, FieldRow, Notice, Screen, Section, Toggle, Txt, Wrap, toast } from "../src/components/ui";
import { addReadings } from "../src/data/readingActions";
import { useLibrary } from "../src/data/store";
import { MAX_PAGES, MAX_VOLUMES } from "../src/domain/backup";
import { monthName, monthOf, today } from "../src/domain/dates";
import { collectionCover, progress, ranges, typeLabel, type Collection, type CollectionType, type Library } from "../src/domain/model";
import { alreadyListed, byline, parseVolumes, spread, waiting, whenName } from "../src/domain/reading";
import { fold } from "../src/domain/search";
import { CatalogRow, inLibrary, useCatalogSearch } from "../src/features/Catalog";
import { MonthPicker } from "../src/features/MonthPicker";
import { space } from "../src/theme/theme";

interface Work {
  title: string;
  author: string;
  type: CollectionType;
  cover?: string;
  pages?: number;
  totalVolumes?: number;
  collection?: Collection;
  /** Title and author are still to be typed. */
  manual?: boolean;
}
const fromLibrary = (c: Collection): Work => ({
  title: c.title,
  author: c.author,
  type: c.type,
  totalVolumes: c.totalVolumes,
  collection: c,
});

export default function Plan() {
  const { when } = useLocalSearchParams<{ when?: string }>();
  const lib = useLibrary();
  const [type, setType] = useState<CollectionType>("manga");
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Work>();
  const { waiting: searching, items, error } = useCatalogSearch(type, text);
  const start = when && /^\d{4}-(0[1-9]|1[0-2])$/.test(when) ? when : monthOf(today());

  if (picked) return <Details work={picked} start={start} onBack={() => setPicked(undefined)} />;

  const words = fold(text);
  const mine = lib.collections.filter(
    (c) => c.type === type && (words ? fold(`${c.title} ${c.author}`).includes(words) : waiting(lib, c).length > 0),
  );
  const found = items?.filter((item) => !inLibrary(lib, item));
  return (
    <Screen back title="Programar leitura" kanji={["読"]}>
      <View style={{ gap: space.lg }}>
        <Wrap>
          {(Object.keys(typeLabel) as CollectionType[]).map((t) => (
            <Chip key={t} label={typeLabel[t]} selected={t === type} onPress={() => setType(t)} />
          ))}
        </Wrap>
        <Field
          label="O que você vai ler?"
          value={text}
          onChangeText={setText}
          autoCorrect={false}
          placeholder={type === "manga" ? "Monster, 20th Century Boys…" : type === "hq" ? "Sandman, Saga…" : "Duna, Dom Casmurro…"}
          hint="Não precisa estar na sua biblioteca"
        />
      </View>

      {mine.length ? (
        <Section title={words ? "Na sua biblioteca" : "Na estante, sem ler"}>
          {mine.map((c) => (
            <CollectionOption key={c.id} lib={lib} c={c} onPress={() => setPicked(fromLibrary(c))} />
          ))}
        </Section>
      ) : null}

      {words ? (
        <Section title="No catálogo">
          {error ? <Notice text={error} /> : null}
          {searching ? <Txt soft>Procurando…</Txt> : null}
          {found && !searching && !found.length ? <Txt soft>Nada mais encontrado. Tente o título original, ou cadastre à mão.</Txt> : null}
          <View style={{ gap: space.md, opacity: searching ? 0.5 : 1 }}>
            {found?.map((item) => (
              <CatalogRow key={item.key} item={item} onPress={() => setPicked(item)} />
            ))}
          </View>
        </Section>
      ) : null}
      <Button
        title="Cadastrar à mão"
        icon="create-outline"
        style={{ alignSelf: "flex-start", marginTop: space.xl }}
        onPress={() => setPicked({ title: text.trim(), author: "", type, manual: true })}
      />
    </Screen>
  );
}

function CollectionOption({ lib, c, onPress }: { lib: Library; c: Collection; onPress: () => void }) {
  const unread = waiting(lib, c);
  const p = progress(lib, c);
  const note = unread.length
    ? c.totalVolumes === 1
      ? "Ainda não lido"
      : `Não lidos: ${ranges(unread)}`
    : p.owned
      ? "Tudo que você tem já foi lido"
      : "Você ainda não tem";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.title}, ${note}`}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", gap: space.lg, alignItems: "center", opacity: pressed ? 0.7 : 1 })}
    >
      <Cover cover={collectionCover(lib, c)} title={c.title} width={60} />
      <View style={{ flex: 1 }}>
        <Txt bold numberOfLines={2}>{c.title}</Txt>
        {c.author ? <Txt small soft numberOfLines={1}>{c.author}</Txt> : null}
        <Txt small>{note}</Txt>
      </View>
    </Pressable>
  );
}

function Details({ work, start, onBack }: { work: Work; start: string; onBack: () => void }) {
  const lib = useLibrary();
  const router = useRouter();
  const c = work.collection;
  const [title, setTitle] = useState(work.title);
  const [author, setAuthor] = useState(work.author);
  const listed = (number?: number) => alreadyListed(lib, { type: work.type, title, number });

  const total = work.totalVolumes ?? 0;
  const free = Array.from({ length: total }, (_, i) => i + 1).filter((n) => total > 1 && !listed(n));
  const unread = c ? waiting(lib, c).filter((n) => free.includes(n)) : [];
  const [chosen, setChosen] = useState<number[]>(() => (unread.length ? unread.slice(0, 1) : []));
  const [typed, setTyped] = useState("");
  const [when, setWhen] = useState(start);
  const [perMonth, setPerMonth] = useState(0);
  const now = monthOf(today());
  const past = when.length === 7 && when < now;
  // A month that is over is usually filled in with what was read then.
  const [already, setAlready] = useState<boolean>();
  const canBeRead = when.length === 7 && when <= now;
  const read = canBeRead && (already ?? past);
  const [pagesText, setPages] = useState(work.pages ? String(work.pages) : "");

  const book = work.type === "livro";
  const byChips = total > 1;
  const byText = !book && !total;
  const parsed = byText ? parseVolumes(typed, MAX_VOLUMES) : undefined;
  const numbers = byChips ? [...chosen].sort((a, b) => a - b) : byText ? (parsed ?? []) : c ? [1] : [];
  const taken = numbers.length && !(c && total === 1) ? numbers.filter((n) => listed(n)) : listed() ? [0] : [];
  const pages = pagesText.trim() ? (/^\d{1,4}$/.test(pagesText.trim()) ? Number(pagesText) : 0) : undefined;
  const months = spread(when, Math.max(1, numbers.length), read ? 0 : perMonth);
  const last = months.at(-1)!;

  const problem = !title.trim()
    ? "Diga o nome da obra."
    : byChips && !numbers.length
      ? "Escolha pelo menos um volume."
      : byText && !parsed
        ? "Escreva os volumes como 1-3, 5."
        : pages === 0
          ? "Confira o número de páginas."
          : undefined;

  const save = () => {
    addReadings({
      title: title.trim(),
      author: author.trim(),
      type: work.type,
      collectionId: c?.id,
      numbers,
      cover: work.cover,
      pages,
      when,
      perMonth: read ? 0 : perMonth,
      read,
    });
    toast(`${title.trim()} entrou na lista${when.length === 7 ? ` de ${monthName(when)}` : ""}.`);
    if (router.canGoBack()) router.back();
    else router.replace("/reading");
  };

  return (
    <Screen title={title || "Nova leitura"} kanji={["読"]}>
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: "row", gap: space.lg }}>
          <Cover cover={c ? collectionCover(lib, c) : work.cover} title={title || "?"} width={104} />
          <View style={{ flex: 1, gap: space.sm, alignItems: "flex-start" }}>
            <Txt>{byline({ type: work.type, author })}</Txt>
            <Button title="Escolher outra" kind="plain" style={{ marginLeft: -space.sm }} onPress={onBack} />
          </View>
        </View>
        {work.manual ? (
          <FieldRow>
            <Field label="Nome" value={title} onChangeText={setTitle} autoFocus={!work.title} />
            <Field label="Autor" value={author} onChangeText={setAuthor} placeholder="opcional" />
          </FieldRow>
        ) : null}
        {book ? (
          <Field
            label="Páginas"
            value={pagesText}
            onChangeText={setPages}
            keyboardType="number-pad"
            maxLength={String(MAX_PAGES).length}
            placeholder="opcional"
            hint="Para acompanhar em que página você parou"
          />
        ) : null}
      </View>

      {byChips ? (
        <Section title="Quais volumes?">
          <Wrap>
            {unread.length > 1 ? (
              <Chip label="Os não lidos" selected={same(chosen, unread)} onPress={() => setChosen(same(chosen, unread) ? [] : unread)} />
            ) : null}
            {free.length > 1 ? (
              <Chip label="Todos" selected={same(chosen, free)} onPress={() => setChosen(same(chosen, free) ? [] : free)} />
            ) : null}
            {free.map((n) => (
              <Chip
                key={n}
                label={String(n)}
                selected={chosen.includes(n)}
                onPress={() => setChosen(chosen.includes(n) ? chosen.filter((x) => x !== n) : [...chosen, n])}
              />
            ))}
          </Wrap>
          {free.length < total ? (
            <Txt small soft>
              Já na lista: {ranges(Array.from({ length: total }, (_, i) => i + 1).filter((n) => !free.includes(n)))}.
            </Txt>
          ) : null}
        </Section>
      ) : byText ? (
        <Section title="Quais volumes?">
          <Field
            label="Volumes"
            value={typed}
            onChangeText={setTyped}
            placeholder="1-3, 5"
            hint="Deixe vazio se for volume único"
            keyboardType="numbers-and-punctuation"
          />
        </Section>
      ) : null}

      <Section title="Quando?">
        <MonthPicker label="Mês" value={when} onChange={setWhen} />
        {canBeRead ? <Toggle label="Já li" hint="Entra na lista como leitura feita" value={read} onChange={setAlready} /> : null}
        {numbers.length > 1 && when.length === 7 && !read ? (
          <View style={{ gap: 6 }}>
            <Txt small soft>Ritmo</Txt>
            <Wrap>
              <Chip label={`Todos em ${monthName(when)}`} selected={!perMonth} onPress={() => setPerMonth(0)} />
              {[1, 2, 3, 4]
                .filter((n) => n < numbers.length)
                .map((n) => (
                  <Chip key={n} label={`${n} por mês`} selected={perMonth === n} onPress={() => setPerMonth(n)} />
                ))}
            </Wrap>
            {perMonth ? <Txt small soft>Termina em {whenName(last, when.slice(0, 4))}.</Txt> : null}
          </View>
        ) : null}
      </Section>

      <View style={{ gap: space.md, marginTop: space.xl }}>
        {taken.length ? (
          <Notice strong text={taken[0] ? `Já na lista: ${title} ${ranges(taken)}.` : `${title} já está na lista, ${whenText(listed()!.when)}.`} />
        ) : problem && numbers.length + typed.length ? (
          <Notice text={problem} />
        ) : null}
        <Button title="Pôr na lista" kind="primary" disabled={!!problem || taken.length > 0} onPress={save} />
      </View>
    </Screen>
  );
}

const same = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));
const whenText = (when: string) => (when.length === 7 ? `em ${whenName(when, today().slice(0, 4))}` : whenName(when, today().slice(0, 4)));
