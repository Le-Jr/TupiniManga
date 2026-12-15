import React from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { IconName } from "../../src/components/ui";
import { fonts, useTheme } from "../../src/theme/theme";

const BAR = "#141216";

function icon(name: IconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    const { c } = useTheme();
    return (
      <View style={{ width: 46, height: 30, alignItems: "center", justifyContent: "center" }}>
        {focused ? (
          <View style={{ position: "absolute", width: 42, height: 30, backgroundColor: c.fill, transform: [{ skewX: "-14deg" }] }} />
        ) : null}
        <Ionicons name={name} color="#FFFFFF" size={21} />
      </View>
    );
  };
}

export default function TabsLayout() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#FFFFFF",
        tabBarInactiveTintColor: "#C9C0C5",
        tabBarStyle: { backgroundColor: BAR, borderTopWidth: 0, height: 66 + insets.bottom, paddingTop: 4 },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 16 },
        tabBarLabelPosition: "below-icon",
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Início", tabBarIcon: icon("home") }} />
      <Tabs.Screen name="library" options={{ title: "Biblioteca", tabBarIcon: icon("library") }} />
      <Tabs.Screen name="shopping" options={{ title: "Compras", tabBarIcon: icon("bag") }} />
      <Tabs.Screen name="spending" options={{ title: "Gastos", tabBarIcon: icon("wallet") }} />
      <Tabs.Screen name="settings" options={{ title: "Ajustes", tabBarIcon: icon("settings") }} />
    </Tabs>
  );
}
