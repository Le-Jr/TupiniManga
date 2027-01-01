// New collection: find it by name, then say whether it starts now or later.
import React, { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Cover } from "../src/components/books";
import { Panel } from "../src/components/manga";
import { Button, Chip, Field, FieldRow, Heading, Notice, Screen, Section, Toggle, Txt, Wrap, toast } from "../src/components/ui";
import { addCollection, newCollection } from "../src/data/actions";
import { useLibrary } from "../src/data/store";
import { MAX_VOLUMES } from "../src/domain/backup";
import { typeLabel, type Collection, type CollectionType } from "../src/domain/model";
import { moneyInput, parseMoney } from "../src/domain/money";
import { openCollections } from "../src/domain/rules";
import { CatalogRow, inLibrary, useCatalogSearch } from "../src/features/Catalog";
import { openCollectionEditor } from "../src/features/CollectionEditor";
import { releasedVolumes, type CatalogItem } from "../src/services/catalog";
import { space, useTheme } from "../src/theme/theme";

export default function Add() {
  const lib = useLibrary();
  const router = useRouter();
  const [type, setType] = useState<CollectionType>("manga");
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<CatalogItem>();
  const { waiting, items, error } = useCatalogSearch(type, text);

  const manual = () =>
    openCollectionEditor({ ...newCollection(), title: text.trim(), type, status: "futura" }, (id) =>
      router.replace({ pathname: "/collection/[id]", params: { id } }),
    );

  if (picked) return <Details item={picked} onBack={() => setPicked(undefined)} />;

  return (
    <Screen back title="Nova coleção" kanji={["新"]}>
      <View style={{ gap: space.lg }}>
        <Wrap>
          {(Object.keys(typeLabel) as CollectionType[]).map((t) => (
            <Chip key={t} label={typeLabel[t]} selected={t === type} onPress={() => setType(t)} />
          ))}
        </Wrap>
        <Field
          label="Qual obra?"
          value={text}
          onChangeText={setText}
          autoFocus
          autoCorrect={false}
          placeholder={type === "manga" ? "Berserk, 20th Century Boys…" : type === "hq" ? "Sandman, Saga…" : "Duna, Fundação…"}
        />
        {error ? <Notice text={error} /> : null}
        {waiting ? <Txt soft>Procurando…</Txt> : null}
        {items && !waiting && !items.length ? <Txt soft>Nada encontrado. Tente o título original, ou cadastre à mão.</Txt> : null}
        <View style={{ gap: space.md, opacity: waiting ? 0.5 : 1 }}>
          {items?.map((item) => {
            const has = inLibrary(lib, item);
            return (
              <CatalogRow
                key={item.key}
                item={item}
                note={has && "Já está na biblioteca"}
                onPress={() =>
                  has ? router.push({ pathname: "/collection/[id]", params: { id: has.id } }) : setPicked(item)
                }
              />
            );
          })}
        </View>
        <Button title="Cadastrar à mão" icon="create-outline" style={{ alignSelf: "flex-start" }} onPress={manual} />
      </View>
    </Screen>
  );
}

function Details({ item, onBack }: { item: CatalogItem; onBack: () => void }) {
  const lib = useLibrary();
  const router = useRouter();
  const { c } = useTheme();
  const [base] = useState<Collection>(() => ({
    ...newCollection(),
    author: item.author,
    type: item.type,
    anilistId: item.anilistId,
    // Only art the app cannot find again by itself is stored.
    cover: item.type === "manga" ? undefined : item.cover,
  }));
  const [title, setTitle] = useState(item.title);
  const [total, setTotal] = useState(item.totalVolumes ? String(item.totalVolumes) : "");
  const [ongoing, setOngoing] = useState(item.ongoing);
  const [now, setNow] = useState(false);
  const [owned, setOwned] = useState<number[]>([]);
  const [price, setPrice] = useState(moneyInput(undefined));
  const [error, setError] = useState<string>();
  const typed = useRef(false);

  useEffect(() => {
    if (item.totalVolumes || item.type !== "manga") return;
    let live = true;
    releasedVolumes(item).then(
      (n) => live && n && !typed.current && setTotal(String(n)),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [item]);

  const count = /^\d{1,3}$/.test(total) ? Number(total) : 0;
  const numbers = Array.from({ length: count }, (_, i) => i + 1);
  const mine = owned.filter((n) => n <= count);
  const open = openCollections(lib);
  const crowded = now && lib.prefs.alerts.abertas && open.length >= lib.prefs.maxOpen;
  const estPrice = price.trim() ? parseMoney(price) : undefined;

  const save = () => {
    if (!count) return setError(`Diga quantos volumes são, de 1 a ${MAX_VOLUMES}.`);
    if (price.trim() && estPrice === undefined) return setError("Confira o preço: use um valor como 39,90.");
    const why = addCollection(
      { ...base, title, totalVolumes: count, ongoing, estPrice, short: !ongoing && count <= 4, status: now ? "ativa" : "futura" },
      now ? mine : [],
    );
    if (why) return setError(why);
    toast(now ? `${title} está na estante.` : `${title} entrou na fila.`);
    router.replace({ pathname: "/collection/[id]", params: { id: base.id } });
  };

  return (
    <Screen title={title || item.title} kanji={["新"]}>
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: "row", gap: space.lg }}>
          <Cover cover={item.cover} title={item.title} width={124} />
          <View style={{ flex: 1, gap: space.sm, alignItems: "flex-start" }}>
            <Txt>{item.author}</Txt>
            <Txt small soft>{[typeLabel[item.type], item.year ?? ""].filter(Boolean).join(" · ")}</Txt>
            <Button title="Escolher outra" kind="plain" style={{ marginLeft: -space.sm }} onPress={onBack} />
          </View>
        </View>

        <FieldRow>
          {[
            { later: true, head: "Começar depois", body: "Vai para a fila. Não conta como série aberta." },
            { later: false, head: "Já comecei", body: "Vai para a estante, com os volumes que você tem." },
          ].map((o) => {
            const on = o.later !== now;
            return (
              <Pressable
                key={o.head}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setNow(!o.later)}
              >
                <Panel slantTop={o.later ? 8 : -8} slantBottom={o.later ? -8 : 8} fill={on ? c.fill : c.paper}>
                  <Heading style={{ color: on ? c.onFill : c.ink }}>{o.head}</Heading>
                  <Txt small style={{ color: on ? c.onFill : c.inkSoft }}>{o.body}</Txt>
                </Panel>
              </Pressable>
            );
          })}
        </FieldRow>
        {crowded ? (
          <Notice text={`Você já tem ${open.length} séries abertas: ${open.map((x) => x.title).join(", ")}.`} />
        ) : null}
        {error ? <Notice strong text={error} /> : null}

        {now && count ? (
          <Section title="Quais você tem?">
            <Wrap>
              <Chip
                label={mine.length === count ? "Nenhum" : "Todos"}
                onPress={() => setOwned(mine.length === count ? [] : numbers)}
              />
              {numbers.map((n) => (
                <Chip
                  key={n}
                  label={String(n)}
                  selected={mine.includes(n)}
                  onPress={() => setOwned(mine.includes(n) ? mine.filter((x) => x !== n) : [...mine, n])}
                />
              ))}
            </Wrap>
          </Section>
        ) : null}

        <Section title="Detalhes">
          <Field label="Nome na estante" value={title} onChangeText={setTitle} />
          <FieldRow>
            <Field
              label={ongoing ? "Volumes lançados" : "Total de volumes"}
              value={total}
              onChangeText={(t) => {
                typed.current = true;
                setError(undefined);
                setTotal(t);
              }}
              keyboardType="number-pad"
              maxLength={3}
              hint="Da edição que você vai comprar"
            />
            <Field label="Preço por volume (R$)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="opcional" />
          </FieldRow>
          <Toggle label="Ainda em publicação" value={ongoing} onChange={setOngoing} />
        </Section>
        <Button title={now ? "Pôr na estante" : "Pôr na fila"} kind="primary" onPress={save} />
      </View>
    </Screen>
  );
}
