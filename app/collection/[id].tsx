import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Cover, CoverZoom, Spines, VolumeTile } from "../../src/components/books";
import { Button, Chip, Confirm, IconButton, Notice, Screen, Section, Txt, Wrap, toast, useGrid } from "../../src/components/ui";
import { deleteCollection, saveCollection, startCollection } from "../../src/data/actions";
import { findCovers, useLibrary } from "../../src/data/store";
import {
  collectionCover,
  isOwned,
  priorityLabel,
  progress,
  ranges,
  statusLabel,
  typeLabel,
  volumeArt,
  volumesOf,
  type Volume,
} from "../../src/domain/model";
import { formatMoney } from "../../src/domain/money";
import { cannotConclude } from "../../src/domain/rules";
import { collectionCost } from "../../src/domain/spending";
import { openPurchase } from "../../src/features/BuySheet";
import { openCollectionEditor } from "../../src/features/CollectionEditor";
import { CoverPicker } from "../../src/features/CoverPicker";
import { startText } from "../../src/features/Queue";
import { space } from "../../src/theme/theme";

const filters: Record<string, { label: string; test: (v: Volume) => boolean }> = {
  todos: { label: "Todos", test: () => true },
  tenho: { label: "Tenho", test: isOwned },
  faltam: { label: "Faltam", test: (v) => !isOwned(v) },
  naoLidos: { label: "Não lidos", test: (v) => isOwned(v) && !v.read },
};

export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useLibrary();
  const router = useRouter();
  const grid = useGrid(96);
  const [filter, setFilter] = useState("todos");
  const [zoom, setZoom] = useState(false);
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState(false);

  const c = lib.byId[id];
  if (!c)
    return (
      <Screen back title="Coleção não encontrada">
        <Txt soft>Ela pode ter sido excluída.</Txt>
      </Screen>
    );
  const p = progress(lib, c);
  const cost = collectionCost(lib, c);
  const volumes = volumesOf(lib, c);
  const shown = volumes.filter(filters[filter]!.test);
  const cover = collectionCover(lib, c);
  const canConclude = c.status !== "concluida" && !cannotConclude(lib, c);
  const missingCovers = volumes.some((v) => volumeArt(lib, c, v.number).borrowed);

  const refreshCovers = async () => {
    setBusy(true);
    try {
      const n = await findCovers(c);
      toast(n ? `${n} de ${c.totalVolumes} volumes com capa.` : "Não achei capas por volume. A arte da série entra no lugar.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não deu para buscar as capas.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      back
      kanji={["巻"]}
      title={c.title}
      actions={<IconButton icon="create-outline" label="Editar coleção" onPress={() => openCollectionEditor(c)} />}
    >
      <View style={{ gap: space.lg }}>
        <View style={{ flexDirection: "row", gap: space.lg }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Ampliar capa" onPress={() => setZoom(true)}>
            <Cover cover={cover} title={c.title} width={120} />
          </Pressable>
          <View style={{ flex: 1, gap: space.xs }}>
            {c.author ? <Txt>{c.author}</Txt> : null}
            <Txt small soft>
              {[typeLabel[c.type], c.publisher, c.short ? "obra curta" : "", c.ongoing ? "em publicação" : ""].filter(Boolean).join(" · ")}
            </Txt>
            <Txt small soft>{statusLabel[c.status]}, prioridade {priorityLabel[c.priority].toLowerCase()}</Txt>
            <Button
              title="Trocar capa"
              kind="plain"
              style={{ alignSelf: "flex-start", marginLeft: -space.sm }}
              onPress={() => setPicking(true)}
            />
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Spines volumes={volumes} height={48} />
          <Txt>
            {p.owned} de {p.total} na estante, {p.read} {p.read === 1 ? "lido" : "lidos"}.
            {p.missing.length ? ` Faltam ${ranges(p.missing)}.` : ""}
          </Txt>
          <Txt soft>
            {cost.spent ? `Gasto de ${formatMoney(cost.spent)}` : "Nenhum preço registrado"}
            {cost.average ? `, média de ${formatMoney(cost.average)} por volume` : ""}
            {cost.missing && cost.toComplete !== undefined ? `. Para completar, cerca de ${formatMoney(cost.toComplete)}` : ""}.
          </Txt>
        </View>

        {c.status === "pausada" ? <Notice icon="pause-outline" text="Essa coleção está pausada." /> : null}
        {canConclude ? (
          <View style={{ gap: space.sm }}>
            <Notice
              icon="checkmark-outline"
              text={
                p.read === p.total
                  ? "Todos os volumes na estante e lidos."
                  : `Todos os volumes na estante. Falta ler ${ranges(p.unread)}; o ideal é concluir depois.`
              }
            />
            <Button
              title="Marcar coleção como concluída"
              onPress={() => {
                const why = saveCollection({ ...c, status: "concluida" });
                toast(why ?? `${c.title} concluída.`);
              }}
            />
          </View>
        ) : null}
        {c.notes ? <Txt soft>{c.notes}</Txt> : null}

        {c.status === "futura" ? <Button title="Começar esta coleção" icon="play" kind="primary" onPress={() => setStarting(true)} /> : null}
        <Wrap>
          <Button
            title="Registrar compra"
            kind={c.status === "futura" ? "secondary" : "primary"}
            icon="add"
            onPress={() => openPurchase(c.id, p.missing[0])}
          />
          {missingCovers ? (
            <Button title={busy ? "Buscando capas…" : "Buscar capas"} icon="search" disabled={busy} onPress={() => void refreshCovers()} />
          ) : null}
        </Wrap>
      </View>

      <Section title="Volumes">
        <Wrap>
          {Object.entries(filters).map(([k, f]) => (
            <Chip key={k} label={`${f.label} ${volumes.filter(f.test).length}`} selected={filter === k} onPress={() => setFilter(k)} />
          ))}
        </Wrap>
        <Wrap style={{ columnGap: grid.gap, rowGap: space.lg }}>
          {shown.map((v) => (
            <VolumeTile
              key={v.number}
              lib={lib}
              collection={c}
              volume={v}
              width={grid.item}
              onPress={() =>
                router.push({ pathname: "/volume/[collection]/[number]", params: { collection: c.id, number: String(v.number) } })
              }
            />
          ))}
        </Wrap>
        {shown.length ? null : <Txt soft>Nenhum volume aqui.</Txt>}
      </Section>

      <Section title="Excluir">
        <Button title="Excluir coleção" kind="danger" style={{ alignSelf: "flex-start" }} onPress={() => setDeleting(true)} />
      </Section>

      <CoverZoom visible={zoom} onClose={() => setZoom(false)} cover={cover} title={c.title} />
      {picking ? (
        <CoverPicker
          initialQuery={c.title}
          hasCover={!!c.cover}
          onClose={() => setPicking(false)}
          onPick={(next) => {
            saveCollection({ ...c, cover: next });
            setPicking(false);
          }}
        />
      ) : null}
      <Confirm
        visible={starting}
        title={`Começar ${c.title}?`}
        body={startText(lib, c)}
        action="Começar"
        onClose={() => setStarting(false)}
        onConfirm={() => startCollection(c)}
      />
      <Confirm
        visible={deleting}
        title={`Excluir ${c.title}?`}
        body="Os volumes, preços e anotações desta coleção também serão excluídos, em todos os seus aparelhos."
        action="Excluir"
        onClose={() => setDeleting(false)}
        onConfirm={() => {
          router.back();
          deleteCollection(c.id);
        }}
      />
    </Screen>
  );
}
