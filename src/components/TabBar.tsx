// Bottom bar on phones, side rail on wide screens, with one red plate that
// slides to the current tab.
import React, { useEffect } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Tabs } from "expo-router";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KANJI, type Kanji } from "../theme/kanji";
import { fonts, space } from "../theme/theme";
import { Logo } from "./Logo";
import { HollowKanji } from "./manga";
import type { IconName } from "./ui";

type Props = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

const ICONS: Record<string, IconName> = {
  index: "home",
  library: "library",
  reading: "book",
  shopping: "bag",
  spending: "wallet",
  settings: "settings",
};
export const RAIL = 220;
const ROW = 54;
/** From this width on there is room for the rail beside the page. */
export const useWide = () => useWindowDimensions().width >= 1140;

export function TabBar({ state, descriptors, navigation }: Props) {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const step = wide ? ROW : width / state.routes.length;
  const at = useSharedValue(state.index);
  useEffect(() => {
    at.value = still ? state.index : withSpring(state.index, { damping: 19, stiffness: 210 });
  }, [state.index, still, at]);
  const plate = useAnimatedStyle(() => ({
    transform: [wide ? { translateY: at.value * step } : { translateX: at.value * step }, { skewX: "-14deg" }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      style={[
        { backgroundColor: "#141216", overflow: "hidden" },
        wide ? { width: RAIL, paddingTop: 28 } : { height: 66 + insets.bottom, paddingBottom: insets.bottom },
      ]}
    >
      {wide ? (
        <>
          <View style={{ paddingHorizontal: space.lg, marginBottom: 32 }}>
            <Logo width={RAIL - space.lg * 2} ink="#FFFFFF" />
          </View>
          <View style={{ position: "absolute", left: -34, bottom: -20, pointerEvents: "none" }}>
            {(Object.keys(KANJI) as Kanji[]).slice(0, 2).map((k) => (
              <HollowKanji key={k} glyph={k} size={200} color="#3A343C" />
            ))}
          </View>
        </>
      ) : null}
      <View style={{ flexDirection: wide ? "column" : "row" }}>
        <Animated.View
          style={[
            { position: "absolute", backgroundColor: "#DE1021" },
            wide
              ? { left: -12, width: RAIL - 12, top: 4, height: ROW - 8 }
              : { top: 5, height: 32, width: 46, left: step / 2 - 23 },
            plate,
          ]}
        />
        {state.routes.map((route, i) => {
          const focused = i === state.index;
          const label = descriptors[route.key]?.options.title ?? route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const e = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
              style={({ pressed }) => [
                { opacity: pressed ? 0.6 : 1, alignItems: "center" },
                wide
                  ? { flexDirection: "row", height: ROW, gap: space.md, paddingLeft: space.xl }
                  : { width: step, paddingTop: 10, gap: 8 },
              ]}
            >
              <Ionicons name={ICONS[route.name] ?? "ellipse"} color="#FFFFFF" size={21} />
              <Text
                style={{
                  color: focused ? "#FFFFFF" : "#C9C0C5",
                  fontFamily: wide ? fonts.display : fonts.medium,
                  fontSize: wide ? 17 : 11,
                  lineHeight: wide ? 24 : 16,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
