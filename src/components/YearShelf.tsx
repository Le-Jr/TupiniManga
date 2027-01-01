// Opening of the reading list: the year as a shelf with one pile of books per
// month, and behind it a sun that rises as the goal gets closer.
import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { monthName, monthShort } from "../domain/dates";
import type { Reading } from "../domain/model";
import { fonts, space, useTheme, type Colors } from "../theme/theme";
import { HollowKanji, Petals } from "./manga";
import { IconButton, MAX_WIDTH, Txt } from "./ui";

/** From the top of the pile down: what is done holds up the rest. */
const PILE: Partial<Record<Reading["status"], number>> = { programada: 0, lendo: 1, lida: 2 };
const LINE = 1.5;

const slabColor = (c: Colors, status: Reading["status"]) =>
  status === "lida" ? c.fill : status === "lendo" ? c.ink : c.paper;

/** Books are thick and have a hinge; manga volumes are thin. */
function Slab({ r, width, height }: { r: Reading; width: number; height: number }) {
  const { c } = useTheme();
  let h = 0;
  for (const ch of r.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <View
      style={{
        // Not quite aligned, as in a real pile.
        width: width * (1 - (h % 4) * 0.045),
        height,
        marginTop: -LINE,
        backgroundColor: slabColor(c, r.status),
        borderWidth: LINE,
        borderColor: c.ink,
        transform: [{ translateX: ((h >> 3) % 5) - 2 }],
      }}
    >
      {r.type === "livro" ? (
        <View style={{ position: "absolute", left: "16%", top: 0, bottom: 0, width: LINE, backgroundColor: r.status === "lendo" ? c.bg : c.ink }} />
      ) : null}
    </View>
  );
}

function Swatch({ label, color }: { label: string; color: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 20, height: 9, backgroundColor: color, borderWidth: LINE, borderColor: c.ink }} />
      <Txt small soft>{label}</Txt>
    </View>
  );
}

export function YearShelf({
  year,
  months,
  selected,
  current,
  progress,
  summary,
  onPick,
  onYear,
}: {
  year: string;
  months: { month: string; items: Reading[] }[];
  /** YYYY-MM; undefined when the whole year is shown. */
  selected?: string;
  current: string;
  /** 0 to 1. */
  progress: number;
  summary: string;
  onPick: (month: string) => void;
  onYear: (by: number) => void;
}) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const w = Math.min(width, MAX_WIDTH);
  const roomy = w >= 720;
  const column = (w - space.lg * 2) / 12;
  const slab = Math.min(56, column * 0.86);
  const pileRoom = roomy ? 150 : 128;
  const sky = (roomy ? 350 : 316) + insets.top;
  const sun = roomy ? 290 : Math.min(190, w * 0.49);
  const kanji = roomy ? 132 : 84;

  const thick = (r: Reading) => (r.type === "livro" ? (roomy ? 17 : 14) : roomy ? 11 : 9);
  const piles = months.map(({ month, items }) => ({
    month,
    read: items.filter((r) => r.status === "lida").length,
    items: items.filter((r) => r.status in PILE).sort((a, b) => PILE[a.status]! - PILE[b.status]!),
  }));
  const tallest = Math.max(1, ...piles.map((p) => p.items.reduce((sum, r) => sum + thick(r) - LINE, 0)));
  // One scale for the year, so the piles can be compared.
  const scale = Math.min(1.35, pileRoom / tallest);

  const height = useSharedValue(still ? progress : 0);
  useEffect(() => {
    height.value = still ? progress : withTiming(progress, { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [progress, still, height]);
  // At zero a slice of it is already on the horizon.
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: -(sun * 0.2 + height.value * (sun * 0.8 + 10)) }] }));

  return (
    <View>
      <View style={{ height: sky, overflow: "hidden", borderBottomWidth: 4, borderBottomColor: c.ink }}>
        <View style={{ width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", flex: 1 }}>
          {/* Written downwards, as on the spine of a Japanese book. */}
          <View style={{ position: "absolute", right: roomy ? 24 : 8, top: insets.top + (roomy ? 10 : 104), pointerEvents: "none" }}>
            <HollowKanji glyph="読" size={kanji} color={c.ghost} />
            <HollowKanji glyph="書" size={kanji} color={c.ghost} />
          </View>
          <Animated.View
            style={[
              { position: "absolute", top: sky, right: roomy ? 90 : w * 0.06, width: sun, height: sun, borderRadius: sun / 2, backgroundColor: c.sun },
              rise,
            ]}
          />
          {progress >= 1 ? <Petals width={w} height={sky} /> : null}
          <View style={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.lg }}>
            <Text
              accessibilityRole="header"
              accessibilityLabel={`Lista de leitura de ${year}`}
              style={{ color: c.ink, fontFamily: fonts.display, fontSize: 20, lineHeight: 28 }}
            >
              Lista de leitura
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
              <Text
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={{ color: c.ink, fontFamily: fonts.display, fontSize: roomy ? 104 : 72, lineHeight: roomy ? 116 : 82 }}
              >
                {year}
              </Text>
              <IconButton icon="chevron-back" label="Ano anterior" onPress={() => onYear(-1)} />
              <IconButton icon="chevron-forward" label="Próximo ano" onPress={() => onYear(1)} />
            </View>
            <Txt bold style={{ maxWidth: roomy ? 420 : w * 0.56 }}>{summary}</Txt>
          </View>
        </View>
      </View>

      <View
        style={{
          width: "100%",
          maxWidth: MAX_WIDTH,
          alignSelf: "center",
          flexDirection: "row",
          paddingHorizontal: space.lg,
          marginTop: -(pileRoom + 4),
        }}
      >
        {piles.map((p) => {
          const on = p.month === selected;
          return (
            <Pressable
              key={p.month}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${monthName(p.month)}, ${p.items.length ? `${p.read} de ${p.items.length} lidas` : "nada programado"}`}
              onPress={() => onPick(p.month)}
              style={({ pressed }) => ({ flex: 1, alignItems: "center", opacity: pressed ? 0.6 : 1 })}
            >
              <View style={{ height: pileRoom, justifyContent: "flex-end", alignItems: "center" }}>
                {p.items.map((r) => (
                  <Slab key={r.id} r={r} width={slab} height={Math.max(LINE * 2, (thick(r) - LINE) * scale + LINE)} />
                ))}
              </View>
              <View style={{ marginTop: 10, height: 30, alignSelf: "stretch", alignItems: "center", justifyContent: "center" }}>
                {on ? (
                  <View style={[StyleSheet.absoluteFill, { marginHorizontal: 1, backgroundColor: c.fill, transform: [{ skewX: "-12deg" }] }]} />
                ) : null}
                <Text
                  style={{
                    color: on ? c.onFill : p.month === current ? c.red : c.inkSoft,
                    fontFamily: on || p.month === current ? fonts.bold : fonts.body,
                    fontSize: roomy ? 15 : 12,
                    lineHeight: 20,
                  }}
                >
                  {monthShort(p.month)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {piles.some((p) => p.items.length) ? (
        <View
          style={{
            width: "100%",
            maxWidth: MAX_WIDTH,
            alignSelf: "center",
            flexDirection: "row",
            gap: space.lg,
            paddingHorizontal: space.lg,
            paddingTop: space.sm,
          }}
        >
          <Swatch label="Lida" color={c.fill} />
          <Swatch label="Lendo" color={c.ink} />
          <Swatch label="Programada" color={c.paper} />
        </View>
      ) : null}
    </View>
  );
}
