// Searching the public catalogues as the user types, shared by the screens
// that add something by name.
import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Cover } from "../components/books";
import { Txt } from "../components/ui";
import type { Collection, CollectionType, Library } from "../domain/model";
import { fold } from "../domain/search";
import { searchCatalog, type CatalogItem } from "../services/catalog";
import { space } from "../theme/theme";

export const inLibrary = (lib: Library, item: CatalogItem): Collection | undefined =>
  lib.collections.find((c) => (item.anilistId && c.anilistId === item.anilistId) || fold(c.title) === fold(item.title));

export interface CatalogSearch {
  /** Long enough to search. */
  ready: boolean;
  /** The answer on screen is for an earlier text. */
  waiting: boolean;
  items?: CatalogItem[];
  error?: string;
}
export function useCatalogSearch(type: CollectionType, typed: string): CatalogSearch {
  const text = typed.trim();
  const [result, setResult] = useState<{ key: string; items?: CatalogItem[]; error?: string }>();
  const key = `${type}|${text}`;
  const ready = text.length >= 2;
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const timer = setTimeout(() => {
      searchCatalog(type, text).then(
        (items) => live && setResult({ key, items }),
        (e: Error) => live && setResult({ key, error: e.message }),
      );
    }, 450);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, ready, type, text]);
  const waiting = ready && result?.key !== key;
  return { ready, waiting, items: ready ? result?.items : undefined, error: ready && !waiting ? result?.error : undefined };
}

export function CatalogRow({ item, note, onPress }: { item: CatalogItem; note?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}${note ? `, ${note.toLowerCase()}` : ""}`}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", gap: space.lg, alignItems: "center", opacity: pressed ? 0.7 : 1 })}
    >
      <Cover cover={item.cover} title={item.title} width={72} />
      <View style={{ flex: 1 }}>
        <Txt bold numberOfLines={2}>{item.title}</Txt>
        {item.author ? <Txt small soft numberOfLines={1}>{item.author}</Txt> : null}
        <Txt small soft>
          {[
            item.totalVolumes ? `${item.totalVolumes} ${item.totalVolumes === 1 ? "volume" : "volumes"}` : "",
            item.ongoing ? "em publicação" : "",
            item.pages ? `${item.pages} páginas` : "",
            item.year ? String(item.year) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </Txt>
        {note ? <Txt small bold>{note}</Txt> : null}
      </View>
    </Pressable>
  );
}
