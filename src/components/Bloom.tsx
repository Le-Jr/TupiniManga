// The rating of a reading: a cherry blossom with one petal per point.
import React from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../theme/theme";

const PETAL = "M50 50C33 41 28 20 41 7L50 16L59 7C72 20 67 41 50 50Z";

export function Bloom({ petals, size = 20 }: { petals: number; size?: number }) {
  const { c } = useTheme();
  const line = size < 30 ? 6 : 4;
  return (
    <Svg width={size} height={size} viewBox="-2 -2 104 104" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2, 3, 4].map((i) => (
        <Path
          key={i}
          d={PETAL}
          transform={`rotate(${i * 72} 50 50)`}
          fill={i < petals ? c.petal : "none"}
          stroke={i < petals ? c.ink : c.lineStrong}
          strokeWidth={line}
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

export function BloomInput({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Nota" style={{ flexDirection: "row", marginLeft: -4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          accessibilityRole="radio"
          accessibilityState={{ checked: n === value }}
          accessibilityLabel={`Nota ${n} de 5`}
          onPress={() => onChange(n === value ? undefined : n)}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            alignItems: "center",
            justifyContent: "center",
            opacity: value && n !== value ? 0.4 : 1,
            transform: [{ scale: pressed ? 0.9 : n === value ? 1.12 : 1 }],
          })}
        >
          <Bloom petals={n} size={38} />
        </Pressable>
      ))}
    </View>
  );
}
