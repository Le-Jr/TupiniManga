// The opening: the sun rises over speed lines, the letters land, a blade
// crosses the page and the two halves slide apart, showing the app.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Path, Polygon } from "react-native-svg";
import { CAP, LETTERS, type Letter } from "../theme/letters";
import { MANGA, TUPINI } from "./Logo";
import { Screentone } from "./manga";
import { markOpened, thump } from "./motion";

const INK = "#141216";
const RED = "#DE1021";
const ANGLE = -14;
// Moments of the animation, in milliseconds.
const LAND = 420;
const STEP = 75;
const PLATE = LAND + TUPINI.letters.length * STEP + 60;
const CUT = 1560;
const PART = 1760;
const END = 2400;

const clamp = Extrapolation.CLAMP;

/** `start` becomes true when the app behind is ready to be shown. */
export function Opening({ start }: { start: boolean }) {
  const still = useReducedMotion();
  const [gone, setGone] = useState(false);
  const t = useSharedValue(0);

  const finish = useCallback(() => {
    markOpened();
    setGone(true);
  }, []);
  useEffect(() => {
    if (!start) return;
    if (still) {
      finish();
      return;
    }
    t.value = withTiming(END, { duration: END, easing: Easing.linear }, (done) => {
      if (done) runOnJS(finish)();
    });
  }, [start, still, t, finish]);
  useAnimatedReaction(
    () => t.value >= PART,
    (now, before) => {
      if (now && !before) runOnJS(markOpened)();
    },
  );
  useAnimatedReaction(
    () => t.value >= CUT,
    (now, before) => {
      if (now && !before) runOnJS(thump)();
    },
  );

  const skip = () => {
    if (!start || t.value >= PART) return;
    cancelAnimation(t);
    t.value = PART;
    t.value = withTiming(END, { duration: 420, easing: Easing.linear }, (done) => {
      if (done) runOnJS(finish)();
    });
  };

  if (gone) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Pular abertura" onPress={skip} style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <Half t={t} side={-1} />
      <Half t={t} side={1} />
      <Blade t={t} />
    </Pressable>
  );
}

/**
 * The upper half overlaps the lower a little, hiding the seam before the cut.
 * Everything on one side of the diagonal. The clip is a rotated box; its
 * content is rotated back, so both halves line up as a single picture.
 */
function Half({ t, side }: { t: SharedValue<number>; side: 1 | -1 }) {
  const { width, height } = useWindowDimensions();
  const d = Math.ceil(Math.hypot(width, height)) + 80;
  const style = useAnimatedStyle(() => {
    const k = interpolate(t.value, [PART, END], [0, 1], clamp);
    return { transform: [{ translateY: side * k * k * d * 0.56 }, { translateX: side * interpolate(t.value, [CUT, PART], [0, 7], clamp) }] };
  });
  return (
    <View style={[styles.center, { pointerEvents: "none" }]}>
      <View style={{ width: d, height: d, transform: [{ rotate: `${ANGLE}deg` }] }}>
        <Animated.View style={[{ position: "absolute", left: 0, top: side < 0 ? 0 : d / 2, width: d, height: d / 2 + (side < 0 ? 1.5 : 0), overflow: "hidden" }, style]}>
          <View
            style={{
              position: "absolute",
              left: 0,
              top: side < 0 ? 0 : -d / 2,
              width: d,
              height: d,
              backgroundColor: INK,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View style={{ transform: [{ rotate: `${-ANGLE}deg` }], width, height }}>
              <Scene t={t} width={width} height={height} />
            </View>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

function Scene({ t, width, height }: { t: SharedValue<number>; width: number; height: number }) {
  const sun = Math.min(width * 0.86, height * 0.62, 540);
  const word = Math.min(width * 0.86, 620);
  const unit = word / TUPINI.width;
  // MANGA is set to the same width as TUPINI, so it comes out larger.
  const big = (word * 0.94) / MANGA.width;
  const plateH = CAP * big + 34;
  const rise = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 120], [0, 1], clamp),
    transform: [{ scale: interpolate(t.value, [0, 330, 450], [0.1, 1.07, 1], clamp) }],
  }));
  const lines = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [60, 260, 1300], [0, 0.55, 0.2], clamp),
    transform: [{ scale: interpolate(t.value, [0, CUT], [0.8, 1.25], clamp) }, { rotate: `${interpolate(t.value, [0, CUT], [0, 5], clamp)}deg` }],
  }));
  const plate = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(t.value, [PLATE - 160, PLATE, PLATE + 70], [-width * 1.2, 14, 0], clamp) }, { skewX: "-11deg" }],
  }));
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.middle, lines]}>
        <SpeedLines size={Math.hypot(width, height)} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.middle, rise]}>
        <View style={{ width: sun, height: sun, borderRadius: sun / 2, backgroundColor: RED, overflow: "hidden", justifyContent: "flex-end" }}>
          <Screentone width={sun} height={sun * 0.5} color="#A60A18" step={13} />
        </View>
      </Animated.View>
      <View style={{ gap: 12 }}>
        <View style={{ width: word, height: CAP * unit }}>
          {TUPINI.letters.map(({ ch, x }, i) => (
            <Falling key={i} t={t} at={LAND + i * STEP} ch={ch} x={x * unit} unit={unit} from={3} />
          ))}
        </View>
        <View style={{ width: word, height: plateH }}>
          <Animated.View style={[{ position: "absolute", left: -10, right: -10, top: 0, bottom: 0, backgroundColor: INK, borderWidth: 4, borderColor: "#FFFFFF" }, plate]} />
          {MANGA.letters.map(({ ch, x }, i) => (
            <Falling key={i} t={t} at={PLATE + 40 + i * 55} ch={ch} x={word * 0.03 + x * big} y={17} unit={big} from={1.9} />
          ))}
        </View>
      </View>
    </View>
  );
}

function Falling({
  t,
  at,
  ch,
  x,
  y = 0,
  unit,
  from,
}: {
  t: SharedValue<number>;
  at: number;
  ch: Letter;
  x: number;
  y?: number;
  unit: number;
  from: number;
}) {
  const { w, d } = LETTERS[ch];
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [at - 130, at - 60], [0, 1], clamp),
    transform: [{ scale: interpolate(t.value, [at - 130, at, at + 60, at + 120], [from, 0.92, 1.05, 1], clamp) }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: x, top: y }, style]}>
      <Svg width={w * unit} height={(CAP + 2) * unit} viewBox={`0 -1 ${w} ${CAP + 2}`}>
        <Path d={d} fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

function SpeedLines({ size }: { size: number }) {
  const rays = useMemo(() => {
    const c = size / 2;
    return Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * Math.PI * 2 + Math.sin(i * 12.9) * 0.05;
      const half = 0.008 + ((i * 7) % 5) * 0.004;
      const inner = c * (0.42 + ((i * 11) % 7) * 0.035);
      const p = (r: number, b: number) => `${c + Math.cos(b) * r},${c + Math.sin(b) * r}`;
      return `${p(inner, a)} ${p(size, a - half)} ${p(size, a + half)}`;
    });
  }, [size]);
  return (
    <Svg width={size} height={size}>
      {rays.map((r) => (
        <Polygon key={r} points={r} fill="#FFFFFF" />
      ))}
    </Svg>
  );
}

function Blade({ t }: { t: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  const d = Math.hypot(width, height) + 80;
  const line = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [CUT - 110, CUT - 100, PART, PART + 120], [0, 1, 1, 0], clamp),
    transform: [
      { rotate: `${ANGLE}deg` },
      { translateX: interpolate(t.value, [CUT - 110, CUT + 30], [-d, 0], clamp) },
      { scaleY: interpolate(t.value, [CUT, CUT + 60, PART], [1, 3.2, 0.6], clamp) },
    ],
  }));
  const flash = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [CUT + 10, CUT + 40, CUT + 170], [0, 0.5, 0], clamp),
  }));
  return (
    <View style={[styles.center, { pointerEvents: "none" }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF" }, flash]} />
      <Animated.View style={[{ width: d, height: 4, backgroundColor: "#FFFFFF" }, line]} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  middle: { alignItems: "center", justifyContent: "center" },
});
