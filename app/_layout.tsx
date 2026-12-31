import React, { useEffect, useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Opening } from "../src/components/Opening";
import { markOpened } from "../src/components/motion";
import { Notice, Toast, Txt } from "../src/components/ui";
import { init, useStore } from "../src/data/store";
import { BuySheetHost } from "../src/features/BuySheet";
import { CollectionEditorHost } from "../src/features/CollectionEditor";
import { Onboarding } from "../src/features/Onboarding";
import { ThemeProvider, space, useTheme } from "../src/theme/theme";

export { ErrorBoundary } from "expo-router";

void SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const { c, dark } = useTheme();
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.meta.onboarded);
  const saveError = useStore((s) => s.saveError);
  const path = usePathname();
  const signingIn = path === "/auth";
  // Only when entering by the front door, not when reloading an inner page.
  const [opening] = useState(path === "/");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    init().catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    if (failed || (ready && !opening)) markOpened();
    if (ready || failed) void SplashScreen.hideAsync().catch(() => {});
  }, [ready, failed, opening]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? "light" : "dark"} />
      {failed ? (
        <View style={{ flex: 1, justifyContent: "center", padding: space.xl }}>
          <Txt>Não foi possível abrir a biblioteca salva neste aparelho. Feche o app e abra de novo.</Txt>
        </View>
      ) : !ready ? null : onboarded || signingIn ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      ) : (
        <Onboarding />
      )}
      {saveError ? <Notice strong text={saveError} /> : null}
      <CollectionEditorHost />
      <BuySheetHost />
      <Toast />
      {opening && !failed ? <Opening start={ready} /> : null}
    </View>
  );
}

const never = () => () => {};

/** The library lives on the device, so on the web nothing is drawn by the server. */
export default function RootLayout() {
  const onDevice = useSyncExternalStore(never, () => true, () => false);
  return onDevice ? <App /> : null;
}

function App() {
  const [loaded, error] = useFonts({
    Gothic: require("../assets/fonts/Gothic-Regular.ttf"),
    GothicMedium: require("../assets/fonts/Gothic-Medium.ttf"),
    GothicBold: require("../assets/fonts/Gothic-Bold.ttf"),
    Reggae: require("../assets/fonts/Reggae.ttf"),
  });
  if (!loaded && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
