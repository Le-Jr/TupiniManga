import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Cover, VolumeTile } from "../../src/components/books";
import { Button, Chip, Screen, Section, Sheet, Toggle, Txt, Wrap, useGrid } from "../../src/components/ui";
import { updateVolume } from "../../src/data/actions";
import { useLibrary } from "../../src/data/store";
import {
  comparePriority,
  getVolume,
  priorityLabel,
  progress,
  ranges,
  statusLabel,
  volumeArt,
  volumeStatus,
  volumeStatusLabel,
} from "../../src/domain/model";
import { formatMoney } from "../../src/domain/money";
import { shoppingList } from "../../src/domain/rules";
import { collectionCost } from "../../src/domain/spending";
import { openPurchase } from "../../src/features/BuySheet";
import { space } from "../../src/theme/theme";

type Sort = "prioridade" | "poucos" | "custo";

export default function Shopping() {
  const lib = useLibrary();
  const router = useRouter();
  const [paused, setPaused] = useState(false);
  const [future, setFuture] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [sort, setSort] = useState<Sort>("prioridade");
  const [picked, setPicked] = useState<{ id: string; n: number }>();
  const [expanded, setExpanded] = useState<string[]>([]);
  const grid = useGrid(92);

  const groups = shoppingList(lib, { paused, future, skipped }).map((g) => {
    const { unit } = collectionCost(lib, g.collection);
    // Gifts on the way cost nothing.
    const count = g.items.filter((v) => !v.gift).length;
    return { ...g, unit, cost: unit === undefined ? undefined : unit * count };
  });
  groups.sort((a, b) =>
    sort === "poucos"
      ? a.items.length - b.items.length
      : sort === "custo"
        ? (a.cost ?? Infinity) - (b.cost ?? Infinity) || comparePriority(a.collection, b.collection)
        : comparePriority(a.collection, b.collection),
  );
  const total = groups.reduce((t, g) => t + (g.cost ?? 0), 0);
  const unpriced = groups.filter((g) => g.cost === undefined).length;
  const count = groups.reduce((t, g) => t + g.items.length, 0);

  const c = picked && lib.byId[picked.id];
  const v = picked && getVolume(lib, picked.id, picked.n);

  return (
    <Screen title="Compras" kanji={["買"]}>
      <View style={{ gap: space.md }}>
        <Txt>
          {count === 0
            ? "Nada faltando nas coleções mostradas."
            : `${count} ${count === 1 ? "volume faltando" : "volumes faltando"}${total ? `, cerca de ${formatMoney(total)}` : ""}.`}
          {unpriced && count ? (
            <Txt soft> {unpriced === 1 ? "1 coleção ainda não tem" : `${unpriced} coleções ainda não têm`} preço médio para estimar.</Txt>
          ) : null}
        </Txt>
        <Wrap>
          <Chip label="Por prioridade" selected={sort === "prioridade"} onPress={() => setSort("prioridade")} />
          <Chip label="Falta menos" selected={sort === "poucos"} onPress={() => setSort("poucos")} />
          <Chip label="Custa menos" selected={sort === "custo"} onPress={() => setSort("custo")} />
        </Wrap>
        <View style={{ gap: 6 }}>
          <Txt small soft>Mostrar também</Txt>
          <Wrap>
            <Chip label="Pausadas" selected={paused} onPress={() => setPaused(!paused)} />
            <Chip label="Fila" selected={future} onPress={() => setFuture(!future)} />
            <Chip label="Não comprar agora" selected={skipped} onPress={() => setSkipped(!skipped)} />
          </Wrap>
        </View>
      </View>

      {groups.map(({ collection, items, cost }) => {
        const all = expanded.includes(collection.id) || items.length <= 6;
        const p = progress(lib, collection);
        return (
          <Section
            key={collection.id}
            title={collection.title}
            action={
              <Button
                title="Abrir"
                kind="plain"
                onPress={() => router.push({ pathname: "/collection/[id]", params: { id: collection.id } })}
              />
            }
          >
            <Txt small soft>
              {priorityLabel[collection.priority]}, {statusLabel[collection.status].toLowerCase()}. Faltam{" "}
              {ranges(items.map((x) => x.number))}
              {p.owned ? ` (você tem ${p.owned})` : ""}
              {cost ? `. Cerca de ${formatMoney(cost)}` : ""}.
            </Txt>
            <Wrap style={{ columnGap: grid.gap, rowGap: space.lg }}>
              {(all ? items : items.slice(0, 6)).map((x) => (
                <VolumeTile
                  key={x.id}
                  lib={lib}
                  collection={collection}
                  volume={x}
                  width={grid.item}
                  onPress={() => setPicked({ id: collection.id, n: x.number })}
                />
              ))}
            </Wrap>
            {all ? null : (
              <Button
                title={`Mostrar os outros ${items.length - 6}`}
                onPress={() => setExpanded([...expanded, collection.id])}
              />
            )}
          </Section>
        );
      })}

      {c && v ? (
        <Sheet
          visible
          onClose={() => setPicked(undefined)}
          title={`${c.title} ${v.number}`}
          footer={
            <Button
              title="Registrar compra"
              kind="primary"
              onPress={() => {
                setPicked(undefined);
                openPurchase(c.id, v.number);
              }}
            />
          }
        >
          <View style={{ flexDirection: "row", gap: space.lg }}>
            <Cover {...volumeArt(lib, c, v.number)} title={c.title} number={v.number} width={96} />
            <View style={{ flex: 1 }}>
              <Txt soft>{volumeStatusLabel[volumeStatus(v)]}</Txt>
              <Toggle label="Desejado" value={v.wanted} onChange={(wanted) => updateVolume(c.id, v.number, { wanted })} />
              <Toggle label="Vou ganhar de presente" value={v.gift} onChange={(gift) => updateVolume(c.id, v.number, { gift })} />
              <Toggle label="Não comprar agora" value={v.skip} onChange={(skip) => updateVolume(c.id, v.number, { skip })} />
            </View>
          </View>
        </Sheet>
      ) : null}
    </Screen>
  );
}
