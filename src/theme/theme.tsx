// Manga page: white paper, black ink and one red, with a blush of sakura.
import React, { createContext, useContext, useMemo } from "react";
import { StyleSheet, useColorScheme } from "react-native";
import { useLibrary } from "../data/store";

const light = {
  bg: "#FDF8F7",
  paper: "#FFFFFF",
  inset: "#F3E9E8",
  line: "#E6D9D8",
  lineStrong: "#A79C9E",
  ink: "#141216",
  inkSoft: "#4F494F",
  inkFaint: "#6E666D",
  /** Red for text and icons. */
  red: "#D30F20",
  /** Red for filled areas; white text reads on it in both themes. */
  fill: "#DE1021",
  onFill: "#FFFFFF",
  blush: "#F8E3E2",
  petal: "#F79BBB",
  /** Page decorations: hollow kanji and the sun. */
  ghost: "#EDB9BB",
  sun: "#E8101F",
  overlay: "#141216B3",
};
const dark: typeof light = {
  bg: "#131115",
  paper: "#1E1B21",
  inset: "#2A262D",
  line: "#383239",
  lineStrong: "#6B626B",
  ink: "#F7F2F3",
  inkSoft: "#C9C0C5",
  inkFaint: "#A1979E",
  red: "#FF6670",
  fill: "#DE1021",
  onFill: "#FFFFFF",
  blush: "#3A1D23",
  petal: "#E57FA3",
  ghost: "#5C2A31",
  sun: "#C90E1C",
  overlay: "#000000CC",
};
export type Colors = typeof light;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 36 };
export const fonts = { body: "Gothic", medium: "GothicMedium", bold: "GothicBold", display: "Reggae" };
/** Manga panels have hard corners. */
export const radius = { cover: 1 };

const Theme = createContext<{ c: Colors; dark: boolean }>({ c: light, dark: false });
export const useTheme = () => useContext(Theme);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const choice = useLibrary().prefs.theme;
  const system = useColorScheme();
  const isDark = choice === "escuro" || (choice === "sistema" && system === "dark");
  const value = useMemo(() => ({ c: isDark ? dark : light, dark: isDark }), [isDark]);
  return <Theme.Provider value={value}>{children}</Theme.Provider>;
}

/** StyleSheet that depends on the theme, built once per palette. */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(
  build: (c: Colors) => T & StyleSheet.NamedStyles<T>,
): () => T {
  const cache = new Map<Colors, T>();
  return function useStyles() {
    const { c } = useTheme();
    let s = cache.get(c);
    if (!s) cache.set(c, (s = StyleSheet.create(build(c))));
    return s;
  };
}
