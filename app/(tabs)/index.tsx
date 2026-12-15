import React from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Polygon } from "react-native-svg";
import { Cover, Spines, VolumeTile } from "../../src/components/books";
import { HollowKanji, Panel, Petals, Screentone } from "../../src/components/manga";
import { Button, Heading, MAX_WIDTH, Notice, Screen, Section, Txt, Wrap } from "../../src/components/ui";
import { startWithSeed } from "../../src/data/actions";
import { useLibrary } from "../../src/data/store";
import { monthLong, monthOf, today } from "../../src/domain/dates";
import { collectionCover, getVolume, progress, ranges, volumesOf, type Collection, type Library, type Volume } from "../../src/domain/model";
import { formatMoney } from "../../src/domain/money";
import { libraryAlerts, openCollections, shoppingList } from "../../src/domain/rules";
import { budgetFor, purchases, spentInMonth } from "../../src/domain/spending";
import { openPurchase } from "../../src/features/BuySheet";
import { Queue } from "../../src/features/Queue";
import { CollectionRow, SpendRow, Strip } from "../../src/features/rows";
import { fonts, space, useTheme } from "../../src/theme/theme";

const INK = "#141216";

export default function Home() {
  const { c: colors } = useTheme();
  const lib = useLibrary();
  const router = useRouter();
  const goTo = (c: Collection) => router.push({ pathname: "/collection/[id]", params: { id: c.id } });
  const goToVolume = (id: string, n: number) =>
    router.push({ pathname: "/volume/[collection]/[number]", params: { collection: id, number: String(n) } });

  if (!lib.collections.length)
    return (
      <Screen title="Changing Library">
        <View style={{ gap: space.lg, maxWidth: 480 }}>
          <Txt>A estante está vazia. Cadastre a primeira coleção ou comece pela sua lista inicial.</Txt>
          <Button title="Nova coleção" kind="primary" icon="add" onPress={() => router.push("/add")} />
          <Button title="Usar a lista inicial" onPress={startWithSeed} />
        </View>
      </Screen>
    );

  const now = today();
  const month = monthOf(now);
  const bought = purchases(lib);
  const spent = spentInMonth(bought, month);
  const limit = budgetFor(lib, month);
  const alerts = libraryAlerts(lib, now);
  const open = openCollections(lib);
  const main =
    lib.collections.find((c) => c.status === "ativa" && c.priority === "principal") ??
    lib.collections.find((c) => c.status === "ativa");
  const all: { c: Collection; v: Volume }[] = lib.collections.flatMap((c) => volumesOf(lib, c).map((v) => ({ c, v })));
  const reading = all.filter(({ v }) => v.reading);
  const arriving = all.filter(({ v }) => !v.received && (v.purchased || v.gift));
  const toBuy = shoppingList(lib, { paused: false, future: false, skipped: false }).slice(0, 8);
  const evaluating = lib.collections.filter((c) => c.status === "avaliacao");
  // Without a book in progress, suggest what is on the shelf unread.
  const nextReads = lib.collections
    .flatMap((c) => {
      const n = progress(lib, c).unread.find((x) => getVolume(lib, c.id, x).received);
      return n ? [{ c, v: getVolume(lib, c.id, n) }] : [];
    })
    .slice(0, 8);

  return (
    <Screen hero={main ? <Hero lib={lib} c={main} onPress={() => goTo(main)} onBuy={openPurchase} /> : undefined} title={main ? undefined : "Changing Library"}>
      <View style={{ gap: space.md }}>
        {alerts.map((a) => (
          <Notice key={a.text} text={a.text} />
        ))}
        <Wrap>
          <Button title="Registrar compra" kind="primary" icon="add" style={{ flexGrow: 1 }} onPress={() => openPurchase()} />
          <Button title="Nova coleção" icon="library-outline" style={{ flexGrow: 1 }} onPress={() => router.push("/add")} />
        </Wrap>
        <Pressable accessibilityRole="button" accessibilityLabel="Ver gastos" onPress={() => router.push("/spending")}>
          <Panel
            fill={INK}
            border={colors.ink}
            slantTop={14}
            slantBottom={-14}
            style={{ marginTop: space.sm }}
            backdrop={(w, h) => <Polygon points={`${w * 0.72},2 ${w - 2},2 ${w - 2},${h - 16} ${w * 0.56},${h - 8}`} fill={colors.fill} />}
          >
            <Txt small style={{ color: "#FFFFFF" }}>Gasto em {monthLong(month)}</Txt>
            <Txt style={{ color: "#FFFFFF", fontFamily: fonts.display, fontSize: 34, lineHeight: 46 }}>{formatMoney(spent)}</Txt>
            <Txt small style={{ color: "#FFFFFF" }}>
              {!limit
                ? "Sem orçamento definido"
                : spent > limit
                  ? `Passou ${formatMoney(spent - limit)} do orçamento`
                  : `Sobram ${formatMoney(limit - spent)} do orçamento`}
            </Txt>
          </Panel>
        </Pressable>
      </View>

      {reading.length ? (
        <Section title="Lendo agora">
          <Strip>
            {reading.map(({ c, v }) => (
              <VolumeTile key={v.id} lib={lib} collection={c} volume={v} width={104} caption="Lendo" onPress={() => goToVolume(c.id, v.number)} />
            ))}
          </Strip>
        </Section>
      ) : nextReads.length ? (
        <Section title="Na estante, esperando leitura">
          <Strip>
            {nextReads.map(({ c, v }) => (
              <VolumeTile key={v.id} lib={lib} collection={c} volume={v} width={104} caption="Não lido" onPress={() => goToVolume(c.id, v.number)} />
            ))}
          </Strip>
        </Section>
      ) : null}

      {arriving.length ? (
        <Section title="A caminho">
          <Strip>
            {arriving.map(({ c, v }) => (
              <VolumeTile
                key={v.id}
                lib={lib}
                collection={c}
                volume={v}
                width={104}
                caption={v.purchased ? "Comprado" : "Presente"}
                onPress={() => goToVolume(c.id, v.number)}
              />
            ))}
          </Strip>
        </Section>
      ) : null}

      {toBuy.length ? (
        <Section title="Próximas compras" action={<Button title="Lista completa" kind="plain" onPress={() => router.push("/shopping")} />}>
          <Strip>
            {toBuy.map(({ collection, items }) => (
              <VolumeTile
                key={collection.id}
                lib={lib}
                collection={collection}
                volume={items[0]!}
                width={104}
                caption={items.length === 1 ? "falta só este" : `faltam ${items.length}`}
                onPress={() => goToVolume(collection.id, items[0]!.number)}
              />
            ))}
          </Strip>
        </Section>
      ) : null}

      <Section title={`Séries abertas: ${open.length} de ${lib.prefs.maxOpen}`}>
        {open.length ? (
          <View style={{ gap: space.lg }}>
            {open.map((c) => (
              <CollectionRow key={c.id} lib={lib} c={c} />
            ))}
          </View>
        ) : (
          <Txt soft>Nenhuma série longa em andamento.</Txt>
        )}
      </Section>

      <Queue lib={lib} />

      {evaluating.length ? (
        <Section title="Em avaliação">
          <Wrap>
            {evaluating.map((c) => (
              <Button key={c.id} title={c.title} onPress={() => goTo(c)} />
            ))}
          </Wrap>
        </Section>
      ) : null}

      <Section title="Últimas compras">
        {bought.length ? (
          <View style={{ gap: space.sm }}>
            {bought.slice(0, 5).map((s) => (
              <SpendRow
                key={s.id}
                lib={lib}
                item={s}
                onPress={() => (s.volume ? goToVolume(s.volume.collectionId, s.volume.number) : router.push("/spending"))}
              />
            ))}
          </View>
        ) : (
          <Txt soft>Nenhuma compra registrada ainda.</Txt>
        )}
      </Section>
    </Screen>
  );
}

/** Opening page: the main collection against the rising sun. */
function Hero({
  lib,
  c,
  onPress,
  onBuy,
}: {
  lib: Library;
  c: Collection;
  onPress: () => void;
  onBuy: (id: string, n: number) => void;
}) {
  const { c: colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const p = progress(lib, c);
  const next = p.missing[0];
  const w = Math.min(width, MAX_WIDTH);
  const cover = Math.min(176, w * 0.42);
  const sun = cover * 1.85;
  const height = cover * 1.45 + 130;
  const kanji = Math.min(170, w * 0.4);
  return (
    <View style={{ paddingTop: insets.top, overflow: "hidden" }}>
      <View style={{ width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", height }}>
        <View style={{ position: "absolute", left: 4, top: 46, flexDirection: "row", pointerEvents: "none" }}>
          <HollowKanji glyph="漫" size={kanji} color={colors.ghost} />
          <HollowKanji glyph="画" size={kanji} color={colors.ghost} />
        </View>
        <View
          style={{
            position: "absolute",
            right: -sun * 0.12,
            top: 34,
            width: sun,
            height: sun,
            borderRadius: sun / 2,
            backgroundColor: colors.sun,
          }}
        />
        <View style={{ position: "absolute", left: 0, bottom: 0, pointerEvents: "none" }}>
          <Screentone width={w * 0.5} height={110} color={colors.ghost} />
        </View>
        <Petals width={w} height={height} />
        <Txt style={{ position: "absolute", left: space.lg, top: 12, fontFamily: fonts.display, fontSize: 19, lineHeight: 28, color: colors.red }}>
          Changing Library
        </Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Coleção principal: ${c.title}`}
          onPress={onPress}
          style={{ position: "absolute", right: w * 0.09, top: 72, transform: [{ rotate: "5deg" }] }}
        >
          <Cover cover={collectionCover(lib, c)} title={c.title} width={cover} />
        </Pressable>
        <View style={{ position: "absolute", left: space.lg, bottom: space.lg, width: w * 0.91 - cover - space.lg * 2, gap: space.sm, alignItems: "flex-start" }}>
          <Heading style={{ fontSize: 36, lineHeight: 42 }} numberOfLines={3}>{c.title}</Heading>
          <Txt bold>
            {p.owned} de {p.total}
            {p.missing.length ? `, faltam ${ranges(p.missing)}` : ", completa"}
          </Txt>
          <View style={{ alignSelf: "stretch" }}>
            <Spines volumes={volumesOf(lib, c)} height={34} />
          </View>
          {next ? <Button title={`Comprei o ${next}`} style={{ marginLeft: -5 }} onPress={() => onBuy(c.id, next)} /> : null}
        </View>
      </View>
    </View>
  );
}
