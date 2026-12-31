// The book-shaped pieces: covers, the seal stamped on them and the row of
// spines that shows a collection at a glance.
import React, { useEffect, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { coverUri, useStore } from "../data/store";
import {
  isOwned,
  volumeArt,
  volumeStatus,
  volumeStatusLabel,
  type Collection,
  type Library,
  type Volume,
  type VolumeStatus,
} from "../domain/model";
import { mangadexImage } from "../services/mangadex";
import { fonts, radius, space, useTheme } from "../theme/theme";
import { IconButton, Txt } from "./ui";

function useCoverUri(cover: string | undefined): string | undefined {
  const photo = cover?.startsWith("cover:") ? cover.slice(6) : undefined;
  const [found, setFound] = useState<{ id: string; uri?: string }>();
  // After a sync, a photo taken on another device may have become available.
  const syncedAt = useStore((s) => (photo ? s.lastSyncAt : undefined));
  useEffect(() => {
    if (!photo) return;
    let live = true;
    void coverUri(photo).then((uri) => live && setFound({ id: photo, uri }));
    return () => {
      live = false;
    };
  }, [photo, syncedAt]);
  if (!photo) return cover;
  return found?.id === photo ? found.uri : undefined;
}

// For books without any picture; white text reads on all of them.
const CLOTH = ["#DE1021", "#141216", "#2B3A67", "#7A1F3D", "#3B3640", "#1F4B4A"];
function cloth(title: string): string {
  let h = 0;
  for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CLOTH[h % CLOTH.length]!;
}

/** Books not owned are in black and white and gain colour when bought. */
const GRAY = (Platform.OS === "web" ? { filter: "grayscale(1)" } : { filter: [{ grayscale: 1 }] }) as ViewStyle;

// Both Open Library and MangaDex keep a smaller file for thumbnails.
const thumbnail = (uri: string) =>
  uri.replace(/(covers\.openlibrary\.org\/.*)-L\.jpg$/, "$1-M.jpg").replace(/(uploads\.mangadex\.org\/.*)\.512\.jpg$/, "$1.256.jpg");

/** Black and white while missing; the colour then wipes in from the left. */
function Tint({
  missing,
  animated,
  width,
  height,
  paper,
  children,
}: {
  missing: boolean;
  animated: boolean;
  width: number;
  height: number;
  paper: string;
  children: React.ReactNode;
}) {
  const still = useReducedMotion();
  const gray = <View style={[{ flex: 1, opacity: 0.62 }, GRAY]}>{children}</View>;
  const t = useSharedValue(missing ? 0 : 1);
  useEffect(() => {
    if (animated) t.value = missing || still ? Number(!missing) : withTiming(1, { duration: 750, easing: Easing.inOut(Easing.cubic) });
  }, [animated, missing, still, t]);
  const wipe = useAnimatedStyle(() => ({ width: t.value * width }));
  if (!animated) return missing ? gray : <View style={{ flex: 1 }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: paper }}>
      {gray}
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden" }, wipe]}>
        <View style={{ width, height }}>{children}</View>
      </Animated.View>
    </View>
  );
}

export function Cover({
  cover,
  title,
  number,
  borrowed,
  width,
  missing,
  animated,
}: {
  cover?: string;
  title: string;
  number?: number;
  /** The picture is the series art: print the number over it. */
  borrowed?: boolean;
  width: number;
  missing?: boolean;
  /** Colour sweeps in when the book stops missing. */
  animated?: boolean;
}) {
  const { c } = useTheme();
  const uri = useCoverUri(cover);
  const [broken, setBroken] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  // Most failures are a passing limit, so a cover gets two more chances.
  useEffect(() => {
    if (!broken || attempt >= 2) return;
    const timer = setTimeout(() => {
      setAttempt(attempt + 1);
      setBroken(undefined);
    }, 4000 * (attempt + 1));
    return () => clearTimeout(timer);
  }, [broken, attempt]);
  const height = Math.round(width * 1.45);
  const source = uri && mangadexImage(width < 150 ? thumbnail(uri) : uri);
  const picture = !!source && broken !== source;
  return (
    <View style={{ width, height, borderRadius: radius.cover, overflow: "hidden", backgroundColor: c.inset, borderWidth: 2, borderColor: c.ink }}>
      <Tint missing={!!missing} animated={!!animated} width={width - 4} height={height - 4} paper={c.inset}>
        {picture ? (
          <Image
            source={source}
            style={{ flex: 1 }}
            contentFit="cover"
            transition={120}
            cachePolicy="disk"
            recyclingKey={source}
            onError={() => setBroken(source)}
            accessible={false}
          />
        ) : (
          <View style={{ flex: 1, backgroundColor: cloth(title), padding: width * 0.08 }}>
            <Text
              numberOfLines={3}
              style={{ color: "#FFFFFF", fontFamily: fonts.display, fontSize: Math.max(9, width * 0.13), lineHeight: Math.max(13, width * 0.18) }}
            >
              {title}
            </Text>
          </View>
        )}
      </Tint>
      {number && (borrowed || !picture) ? (
        <View style={{ position: "absolute", left: -8, bottom: -2, paddingLeft: 8 + width * 0.08, paddingRight: width * 0.14 }}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF", borderWidth: 2, borderColor: "#141216", transform: [{ skewX: "-14deg" }] }]} />
          <Text style={{ color: "#141216", fontFamily: fonts.display, fontSize: width * 0.3, lineHeight: width * 0.42 }}>{number}</Text>
        </View>
      ) : null}
    </View>
  );
}

const SEAL: Partial<Record<VolumeStatus, string>> = {
  lido: "読",
  lendo: "読",
  emprestado: "貸",
  comprado: "待",
  presente: "届",
  desejado: "欲",
};

/** Hanko-style stamp. Decorative: the state is always written out as well. */
export function Seal({ status, size = 26 }: { status: VolumeStatus; size?: number }) {
  const glyph = SEAL[status];
  if (!glyph) return null;
  const solid = status === "lido";
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: 3,
        borderWidth: 1.5,
        borderColor: "#DE1021",
        backgroundColor: solid ? "#DE1021" : "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
        transform: [{ rotate: "-4deg" }],
      }}
    >
      <Text style={{ color: solid ? "#FFFFFF" : "#DE1021", fontFamily: fonts.display, fontSize: size * 0.58, lineHeight: size * 0.82 }}>
        {glyph}
      </Text>
    </View>
  );
}

/** Books rise a little under the mouse and give in under the finger. */
export function lift(s: { pressed: boolean; hovered?: boolean }): ViewStyle {
  return {
    transform: s.pressed ? [{ scale: 0.95 }] : s.hovered ? [{ translateY: -6 }, { rotate: "-1.2deg" }] : [],
    ...(Platform.OS === "web" ? ({ transitionProperty: "transform", transitionDuration: "160ms" } as object) : null),
  };
}

/** Cover + seal + "vol." caption, as used in every grid and row. */
export function VolumeTile({
  lib,
  collection,
  volume,
  width,
  caption,
  onPress,
}: {
  lib: Library;
  collection: Collection;
  volume: Volume;
  width: number;
  /** Replaces the state under the number. */
  caption?: string;
  onPress: () => void;
}) {
  const status = volumeStatus(volume);
  const { title } = collection;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, volume ${volume.number}, ${volumeStatusLabel[status]}`}
      onPress={onPress}
      style={(s) => [{ width, gap: 6 }, lift(s)]}
    >
      <View>
        <Cover {...volumeArt(lib, collection, volume.number)} title={title} number={volume.number} width={width} missing={!isOwned(volume)} />
        <View style={{ position: "absolute", right: 5, top: 5 }}>
          <Seal status={status} />
        </View>
      </View>
      <View>
        <Txt small bold numberOfLines={1}>
          {caption ? `${title} ${volume.number}` : `Vol. ${volume.number}`}
        </Txt>
        <Txt small soft numberOfLines={1}>{caption ?? volumeStatusLabel[status]}</Txt>
      </View>
    </Pressable>
  );
}

/** One spine per volume: solid ink = have, red = read, outline = missing. */
export function Spines({ volumes, height = 30 }: { volumes: Volume[]; height?: number }) {
  const { c } = useTheme();
  const owned = volumes.filter(isOwned).length;
  const read = volumes.filter((v) => v.read).length;
  const many = volumes.length > 40;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${owned} de ${volumes.length} volumes na coleção, ${read} lidos`}
      style={{ flexDirection: "row", alignItems: "flex-end", height, borderBottomWidth: 3, borderBottomColor: c.ink, gap: many ? 1 : 2 }}
    >
      {volumes.map((v) => {
        const fill = v.read ? c.fill : isOwned(v) ? c.ink : many ? c.lineStrong : "transparent";
        return (
          <View
            key={v.number}
            style={{
              flex: 1,
              maxWidth: 14,
              // Slightly uneven heights, as on a real shelf.
              height: (many && !v.read && !isOwned(v) ? 0.45 : 1) * (height - 5 - ((v.number * 7) % 4)),
              backgroundColor: fill,
              borderWidth: fill === "transparent" && !many ? 1 : 0,
              borderBottomWidth: 0,
              borderColor: c.lineStrong,
              borderTopLeftRadius: 1,
              borderTopRightRadius: 1,
            }}
          />
        );
      })}
    </View>
  );
}

/** Full-screen cover with pinch, drag and double tap. */
export function CoverZoom({
  visible,
  onClose,
  ...book
}: {
  visible: boolean;
  onClose: () => void;
  cover?: string;
  borrowed?: boolean;
  title: string;
  number?: number;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* A Modal is a separate native tree, so gestures need their own root. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ZoomBody {...book} onClose={onClose} />
      </GestureHandlerRootView>
    </Modal>
  );
}

function ZoomBody({ onClose, ...book }: { onClose: () => void; cover?: string; borrowed?: boolean; title: string; number?: number }) {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(1);
  const base = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);
  const settle = (to: number) => {
    "worklet";
    scale.value = withTiming(to);
    if (to === 1) {
      x.value = withTiming(0);
      y.value = withTiming(0);
    }
  };
  const pinch = Gesture.Pinch()
    .onStart(() => {
      base.value = scale.value;
    })
    .onUpdate((e) => {
      scale.value = Math.min(5, Math.max(0.8, base.value * e.scale));
    })
    .onEnd(() => {
      if (scale.value < 1.05) settle(1);
    });
  const pan = Gesture.Pan()
    .onStart(() => {
      x0.value = x.value;
      y0.value = y.value;
    })
    .onUpdate((e) => {
      if (scale.value <= 1) return;
      x.value = x0.value + e.translationX;
      y.value = y0.value + e.translationY;
    });
  const twice = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => settle(scale.value > 1 ? 1 : 2.5));
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));
  const w = Math.min(width - space.lg * 2, (height - 140) / 1.45, 620);
  return (
    <View style={{ flex: 1, backgroundColor: "#000000E6", alignItems: "center", justifyContent: "center" }}>
      <Pressable accessibilityLabel="Fechar" style={StyleSheet.absoluteFill} onPress={onClose} />
      <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, twice)}>
        <Animated.View style={style}>
          <Cover {...book} width={w} />
        </Animated.View>
      </GestureDetector>
      <View
        style={{
          position: "absolute",
          top: insets.top + space.sm,
          right: space.sm,
          backgroundColor: c.bg,
        }}
      >
        <IconButton icon="close" label="Fechar" onPress={onClose} />
      </View>
    </View>
  );
}
