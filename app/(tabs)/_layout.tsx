import React from "react";
import { Tabs } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";
import { TabBar, useWide } from "../../src/components/TabBar";
import { useTheme } from "../../src/theme/theme";

export default function TabsLayout() {
  const { c } = useTheme();
  const wide = useWide();
  const still = useReducedMotion();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? "left" : "bottom",
        animation: still ? "none" : "shift",
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Início" }} />
      <Tabs.Screen name="library" options={{ title: "Biblioteca" }} />
      <Tabs.Screen name="reading" options={{ title: "Leitura" }} />
      <Tabs.Screen name="shopping" options={{ title: "Compras" }} />
      <Tabs.Screen name="spending" options={{ title: "Gastos" }} />
      <Tabs.Screen name="settings" options={{ title: "Ajustes" }} />
    </Tabs>
  );
}
