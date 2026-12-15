// The page decorations: rising sun, hollow kanji, slanted ink panels,
// screentone and sakura petals. All decorative, so hidden from screen readers.
import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import { useFocusEffect } from "expo-router";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path, Polygon } from "react-native-svg";
import { KANJI, type Kanji } from "../theme/kanji";
import { fonts, space, useTheme } from "../theme/theme";

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

export function HollowKanji({ glyph, size, color, width = 1.4 }: { glyph: Kanji; size: number; color: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" {...hidden}>
      <Path d={KANJI[glyph]} fill="none" stroke={color} strokeWidth={(width * 100) / size} strokeLinejoin="round" />
    </Svg>
  );
}

/** Dots that shrink away from the bottom left corner. */
export function Screentone({ width, height, color, step = 9 }: { width: number; height: number; color: string; step?: number }) {
  const dots = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let row = 0; row * step < height; row++)
      for (let col = 0; col * step < width; col++) {
        const x = col * step + (row % 2 ? step / 2 : 0);
        const y = height - row * step;
        const r = (1 - Math.hypot(x / width, (row * step) / height)) * step * 0.48;
        if (r > 0.5) out.push([x, y, r]);
      }
    return out;
  }, [width, height, step]);
  return (
    <Svg width={width} height={height} {...hidden}>
      {dots.map(([x, y, r]) => (
        <Circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={color} />
      ))}
    </Svg>
  );
}

/** Red sun and hollow kanji behind the top of a tab. */
export function Backdrop({ kanji }: { kanji: [Kanji, Kanji] | [Kanji] }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const size = Math.min(150, width * 0.36);
  return (
    <View {...hidden} style={[StyleSheet.absoluteFill, { overflow: "hidden", pointerEvents: "none" }]}>
      <View
        style={{
          position: "absolute",
          right: -size * 0.55,
          top: -size * 0.7,
          width: size * 1.7,
          height: size * 1.7,
          borderRadius: size,
          backgroundColor: c.blush,
        }}
      />
      <View style={{ position: "absolute", right: -size * 0.12, top: -size * 0.1, flexDirection: "row" }}>
        {kanji.map((k) => (
          <HollowKanji key={k} glyph={k} size={size} color={c.ghost} />
        ))}
      </View>
    </View>
  );
}

/** Ink-bordered panel whose top and bottom edges can be slanted. */
export function Panel({
  children,
  fill,
  border,
  slantTop = 0,
  slantBottom = 0,
  backdrop,
  style,
}: {
  children: React.ReactNode;
  fill?: string;
  border?: string;
  /** Pixels between the left and right ends; negative tilts the other way. */
  slantTop?: number;
  slantBottom?: number;
  /** Drawn inside the panel, behind the content. */
  backdrop?: (w: number, h: number) => React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const { w, h } = box;
  const e = 1.5;
  const points = [
    [e, e + Math.max(0, slantTop)],
    [w - e, e + Math.max(0, -slantTop)],
    [w - e, h - e - Math.max(0, slantBottom)],
    [e, h - e - Math.max(0, -slantBottom)],
  ]
    .map((p) => p.join(","))
    .join(" ");
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width !== w || layout.height !== h) setBox({ w: layout.width, h: layout.height });
      }}
      style={[{ paddingTop: Math.abs(slantTop) + space.lg, paddingBottom: Math.abs(slantBottom) + space.lg, paddingHorizontal: space.lg }, style]}
    >
      {w ? (
        <View style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]} {...hidden}>
          <Svg width={w} height={h}>
            <Polygon points={points} fill={fill ?? c.paper} stroke={border ?? c.ink} strokeWidth={3} strokeLinejoin="miter" />
            {backdrop?.(w, h)}
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Section title as a manga caption: white on a slanted ink label. */
export function Caption({ children }: { children: string }) {
  const { c } = useTheme();
  return (
    <View style={{ alignSelf: "flex-start", flexShrink: 1, paddingHorizontal: space.md, paddingVertical: 3 }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: c.ink, transform: [{ skewX: "-12deg" }] }]} />
      <Text accessibilityRole="header" style={{ color: c.bg, fontFamily: fonts.display, fontSize: 18, lineHeight: 28 }}>
        {children}
      </Text>
    </View>
  );
}

const PETALS = [
  { left: 0.08, size: 15, time: 11000, start: 0.15, sway: 26 },
  { left: 0.3, size: 11, time: 14000, start: 0.7, sway: -20 },
  { left: 0.52, size: 17, time: 12500, start: 0.4, sway: 30 },
  { left: 0.74, size: 12, time: 15500, start: 0.05, sway: -26 },
  { left: 0.9, size: 14, time: 13000, start: 0.85, sway: -34 },
];

/** A few petals falling across a box. Still when motion is reduced. */
export function Petals({ width, height }: { width: number; height: number }) {
  return (
    <View {...hidden} style={[StyleSheet.absoluteFill, { overflow: "hidden", pointerEvents: "none" }]}>
      {PETALS.map((p) => (
        <Petal key={p.left} {...p} left={p.left * width} height={height} />
      ))}
    </View>
  );
}

function Petal({ left, size, time, start, sway, height }: (typeof PETALS)[number] & { height: number }) {
  const { c } = useTheme();
  const still = useReducedMotion();
  const t = useSharedValue(start);
  useFocusEffect(
    useCallback(() => {
      if (still) return;
      t.value = start;
      t.value = withRepeat(withTiming(start + 1, { duration: time, easing: Easing.linear }), -1);
      return () => cancelAnimation(t);
    }, [still, start, time, t]),
  );
  const style = useAnimatedStyle(() => {
    const k = t.value % 1;
    return {
      opacity: Math.min(1, k * 8, (1 - k) * 8),
      transform: [
        { translateY: k * (height + size) - size },
        { translateX: Math.sin(k * Math.PI * 2) * sway },
        { rotate: `${k * 420}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", left, top: 0 }, style]}>
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Path d="M2 14 C1 6 8 1 18 3 C19 11 12 18 2 14 Z" fill={c.petal} />
      </Svg>
    </Animated.View>
  );
}
