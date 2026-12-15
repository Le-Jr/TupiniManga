// Shared entrances. With "reduce motion" on, everything is simply there.
import React, { useEffect, useSyncExternalStore } from "react";
import { Platform, type StyleProp, type ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

// ---------- opening ----------

let opened = false;
const listeners = new Set<() => void>();
/** Called when the opening starts to part and the app becomes visible. */
export function markOpened() {
  if (opened) return;
  opened = true;
  listeners.forEach((l) => l());
}
export const useOpened = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => opened,
    () => opened,
  );

export function thump() {
  if (Platform.OS !== "web") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

// ---------- entrances ----------

type From = "up" | "left" | "right" | "pop";

/** Brings its content in once, after the opening. */
export function Reveal({
  children,
  from = "up",
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  from?: From;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const still = useReducedMotion();
  const ready = useOpened();
  const t = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!ready || still) return;
    t.value = withDelay(
      delay,
      from === "pop"
        ? withSpring(1, { damping: 13, stiffness: 130 })
        : withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }),
    );
  }, [ready, still, delay, from, t]);
  const move = useAnimatedStyle(() => {
    const k = 1 - t.value;
    return {
      opacity: Math.min(1, t.value * 1.6),
      transform:
        from === "pop"
          ? [{ scale: 0.55 + 0.45 * t.value }]
          : from === "up"
            ? [{ translateY: 26 * k }]
            : [{ translateX: (from === "left" ? -44 : 44) * k }],
    };
  });
  return <Animated.View style={[style, move]}>{children}</Animated.View>;
}

/** Slams its content down like a rubber stamp each time `stamp` changes. */
export function Stamp({ stamp, children }: { stamp: string; children: React.ReactNode }) {
  const still = useReducedMotion();
  const t = useSharedValue(1);
  const last = React.useRef(stamp);
  useEffect(() => {
    if (last.current === stamp) return;
    last.current = stamp;
    if (still) return;
    t.value = 0;
    t.value = withTiming(1, { duration: 300, easing: Easing.in(Easing.cubic) }, (done) => {
      if (done) t.value = withSpring(1, { damping: 8, stiffness: 300, velocity: -3 });
    });
    const timer = setTimeout(thump, 280);
    return () => clearTimeout(timer);
  }, [stamp, still, t]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, 0.2 + t.value),
    transform: [{ scale: 2.8 - 1.8 * t.value }, { rotate: `${(1 - t.value) * -24}deg` }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
