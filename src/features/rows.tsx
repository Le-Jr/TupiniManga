import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Cover, Spines } from "../components/books";
import { Txt } from "../components/ui";
import { formatDate } from "../domain/dates";
import { collectionCover, priorityLabel, volumeArt, progress, statusLabel, volumesOf, type Collection, type Library } from "../domain/model";
import { formatMoney } from "../domain/money";
import type { Spend } from "../domain/spending";
import { space } from "../theme/theme";

export function CollectionRow({ lib, c }: { lib: Library; c: Collection }) {
  const router = useRouter();
  const p = progress(lib, c);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.title}, ${statusLabel[c.status]}, ${p.owned} de ${p.total} volumes`}
      onPress={() => router.push({ pathname: "/collection/[id]", params: { id: c.id } })}
      style={({ pressed }) => ({ flexDirection: "row", gap: space.md, alignItems: "center", opacity: pressed ? 0.7 : 1 })}
    >
      <Cover cover={collectionCover(lib, c)} title={c.title} width={56} />
      <View style={{ flex: 1, gap: space.xs }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm }}>
          <Txt bold numberOfLines={1} style={{ flexShrink: 1 }}>{c.title}</Txt>
          <Txt small soft>{p.owned} de {p.total}</Txt>
        </View>
        <Txt small soft numberOfLines={1}>
          {statusLabel[c.status]} · prioridade {priorityLabel[c.priority].toLowerCase()}
        </Txt>
        <Spines volumes={volumesOf(lib, c)} height={22} />
      </View>
    </Pressable>
  );
}

export function SpendRow({ lib, item, onPress }: { lib: Library; item: Spend; onPress: () => void }) {
  const c = item.volume && lib.byId[item.volume.collectionId];
  const details = [item.date ? formatDate(item.date) : "sem data", item.place, item.impulse ? "por impulso" : ""];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", gap: space.md, alignItems: "center", minHeight: 48, opacity: pressed ? 0.7 : 1 })}
    >
      {item.volume && c ? <Cover {...volumeArt(lib, c, item.volume.number)} title={c.title} number={item.volume.number} width={36} /> : null}
      <View style={{ flex: 1 }}>
        <Txt numberOfLines={1}>{item.label}</Txt>
        <Txt small soft numberOfLines={1}>{details.filter(Boolean).join(" · ")}</Txt>
      </View>
      <Txt soft={!item.price}>{item.price ? formatMoney(item.price) : "sem preço"}</Txt>
    </Pressable>
  );
}

/** Horizontal strip that bleeds to the screen edges. */
export function Strip({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -space.lg }}
      contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}
    >
      {children}
    </ScrollView>
  );
}
