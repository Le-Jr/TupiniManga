import React from "react";
import { Pressable, View } from "react-native";
import Animated, { LinearTransition, useReducedMotion } from "react-native-reanimated";
import { Bloom } from "../components/Bloom";
import { Cover, Seal } from "../components/books";
import { Stamp } from "../components/motion";
import { Bar, IconButton, Txt } from "../components/ui";
import { getVolume, isOwned, type Library, type Reading } from "../domain/model";
import { byline, readingArt, readingState, readingTitle } from "../domain/reading";
import { space, useTheme } from "../theme/theme";

/** The place for the seal: empty until the reading is done. */
function StampBox({ r, title, onPress }: { r: Reading; title: string; onPress: () => void }) {
  const { c } = useTheme();
  const done = r.status === "lida";
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`Marcar ${title} como lida`}
      onPress={onPress}
      style={({ pressed }) => ({ width: 48, height: 48, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
    >
      <Stamp stamp={done ? "lida" : ""}>
        {done || r.status === "lendo" ? (
          <Seal status={done ? "lido" : "lendo"} size={40} />
        ) : (
          <View
            style={{ width: 40, height: 40, borderRadius: 3, borderWidth: 1.5, borderStyle: "dashed", borderColor: c.inkFaint, transform: [{ rotate: "-4deg" }] }}
          />
        )}
      </Stamp>
    </Pressable>
  );
}

export function ReadingRow({
  lib,
  r,
  width,
  onOpen,
  onStamp,
  onUp,
}: {
  lib: Library;
  r: Reading;
  width?: number;
  onOpen: () => void;
  onStamp: () => void;
  /** Absent when there is nothing above to pass. */
  onUp?: () => void;
}) {
  const still = useReducedMotion();
  const title = readingTitle(lib, r);
  const c = r.collectionId ? lib.byId[r.collectionId] : undefined;
  // Only the library knows what is owned; other books may be borrowed.
  const owned = !c || !r.number || isOwned(getVolume(lib, c.id, r.number));
  const state = readingState(r, owned);
  return (
    // The seal lands first, then the row slides to its new place.
    <Animated.View
      layout={still ? undefined : LinearTransition.duration(320).delay(380)}
      style={{ width: width ?? "100%", flexDirection: "row", alignItems: "center", gap: space.sm }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, byline(c ?? r), state].filter(Boolean).join(", ")}
        onPress={onOpen}
        style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, opacity: pressed ? 0.7 : 1 })}
      >
        <Cover {...readingArt(lib, r)} title={title} width={60} missing={r.status === "abandonada"} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold numberOfLines={2}>{title}</Txt>
          <Txt small soft numberOfLines={1}>{byline(c ?? r)}</Txt>
          {state || r.rating ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {r.status === "lida" && r.rating ? <Bloom petals={r.rating} /> : null}
              {state ? <Txt small style={{ flexShrink: 1 }}>{state}</Txt> : null}
            </View>
          ) : null}
          {r.status === "lendo" && r.page && r.pages ? <Bar value={r.page} max={r.pages} over /> : null}
        </View>
      </Pressable>
      {onUp ? <IconButton icon="arrow-up" label={`Ler ${title} antes`} onPress={onUp} /> : null}
      <StampBox r={r} title={title} onPress={onStamp} />
    </Animated.View>
  );
}
