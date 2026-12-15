import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Cover, VolumeTile, lift } from "../../src/components/books";
import { Button, Chip, Field, IconButton, Screen, Section, Txt, Wrap, useGrid } from "../../src/components/ui";
import { useLibrary, useStore } from "../../src/data/store";
import {
  collectionCover,
  progress,
  statusLabel,
  typeLabel,
  volumeStatus,
  volumeStatusLabel,
  type CollectionStatus,
  type CollectionType,
} from "../../src/domain/model";
import { search } from "../../src/domain/search";
import { CollectionRow, Strip } from "../../src/features/rows";
import { space, useTheme } from "../../src/theme/theme";

export default function LibraryScreen() {
  const lib = useLibrary();
  const { c } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<CollectionType>();
  const [status, setStatus] = useState<CollectionStatus>();
  const [list, setList] = useState(false);
  const searchingCovers = useStore((s) => s.searchingCovers);
  const grid = useGrid(128, space.lg);
  const small = useGrid(92);

  const searching = query.trim().length > 0;
  const found = search(lib, query);
  const pass = (c: { type: CollectionType; status: CollectionStatus }) =>
    (!type || c.type === type) && (!status || c.status === status);
  const shown = (searching ? found.collections : lib.collections).filter(pass);
  const volumes = found.volumes.filter((x) => pass(x.collection)).slice(0, 60);

  return (
    <Screen
      title="Biblioteca"
      kanji={["蔵", "書"]}
      actions={
        <>
          <IconButton
            icon={list ? "grid-outline" : "list-outline"}
            label={list ? "Ver capas" : "Ver lista"}
            onPress={() => setList(!list)}
          />
          <IconButton icon="add" label="Nova coleção" onPress={() => router.push("/add")} />
        </>
      }
    >
      <View style={{ gap: space.md, marginBottom: space.lg }}>
        <Field
          label="Buscar"
          value={query}
          onChangeText={setQuery}
          placeholder="Death Note, vol 3, Tezuka, desejado…"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        <Strip>
          {(Object.keys(typeLabel) as CollectionType[]).map((t) => (
            <Chip key={t} label={typeLabel[t]} selected={type === t} onPress={() => setType(type === t ? undefined : t)} />
          ))}
          <View style={{ width: 2, marginVertical: 6, backgroundColor: c.line }} />
          {(Object.keys(statusLabel) as CollectionStatus[]).map((s) => (
            <Chip key={s} label={statusLabel[s]} selected={status === s} onPress={() => setStatus(status === s ? undefined : s)} />
          ))}
        </Strip>
        {searchingCovers ? <Txt small soft>Buscando capas: {searchingCovers}…</Txt> : null}
      </View>

      {list ? (
        <View style={{ gap: space.lg }}>
          {shown.map((c) => (
            <CollectionRow key={c.id} lib={lib} c={c} />
          ))}
        </View>
      ) : (
        <Wrap style={{ columnGap: grid.gap, rowGap: space.xl }}>
          {shown.map((c) => {
            const p = progress(lib, c);
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={`${c.title}, ${statusLabel[c.status]}, ${p.owned} de ${p.total} volumes`}
                onPress={() => router.push({ pathname: "/collection/[id]", params: { id: c.id } })}
                style={(s) => [{ width: grid.item, gap: 6 }, lift(s)]}
              >
                <Cover cover={collectionCover(lib, c)} title={c.title} width={grid.item} missing={p.owned === 0} />
                <View>
                  <Txt bold numberOfLines={1}>{c.title}</Txt>
                  <Txt small soft numberOfLines={1}>{p.owned} de {p.total} · {statusLabel[c.status]}</Txt>
                </View>
              </Pressable>
            );
          })}
        </Wrap>
      )}

      {volumes.length ? (
        <Section title="Volumes">
          <Wrap style={{ columnGap: small.gap, rowGap: space.lg }}>
            {volumes.map(({ collection: c, volume: v }) => (
              <VolumeTile
                key={v.id}
                lib={lib}
                collection={c}
                volume={v}
                width={small.item}
                caption={volumeStatusLabel[volumeStatus(v)]}
                onPress={() =>
                  router.push({ pathname: "/volume/[collection]/[number]", params: { collection: c.id, number: String(v.number) } })
                }
              />
            ))}
          </Wrap>
        </Section>
      ) : null}

      {!shown.length && !volumes.length ? (
        <View style={{ gap: space.md, alignItems: "flex-start" }}>
          <Txt soft>{lib.collections.length ? "Nada encontrado com essa busca e esses filtros." : "Nenhuma coleção ainda."}</Txt>
          {lib.collections.length ? (
            <Button
              title="Limpar busca e filtros"
              onPress={() => {
                setQuery("");
                setType(undefined);
                setStatus(undefined);
              }}
            />
          ) : (
            <Button title="Nova coleção" icon="add" kind="primary" onPress={() => router.push("/add")} />
          )}
        </View>
      ) : null}
    </Screen>
  );
}
