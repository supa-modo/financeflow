import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LockScreen, StorageProblem } from "../components/auth/lock-screen";
import { AppSplash } from "../components/brand/AppSplash";
import { KeyboardSpace } from "../components/ui/keyboard";
import { SheetHost, ToastHost, useSheetOpen } from "../components/ui/sheet";
import { GOOGLE_SANS_FLEX_9PT } from "../constants/typography";
import { PageSkeleton } from "../components/ui/skeleton";
import { AppStoreProvider, useAppStore } from "../lib/AppStore";
import { clearExports } from "../lib/backup";
import { setTab } from "../lib/tabs";
import { colors, stackTransition } from "../lib/theme";

void SplashScreen.preventAutoHideAsync();
export const unstable_settings = { anchor: "index" };

function Root() {
  const [fontsLoaded] = useFonts(GOOGLE_SANS_FLEX_9PT);
  const [splash, setSplash] = useState(true);
  const { status } = useAppStore();
  const reduced = useReducedMotion();
  const covered = useSheetOpen();
  // After the first unlock the pages stay mounted under the lock screen, so a half-filled form is not lost.
  const [entered, setEntered] = useState(false);
  if (status === "open" && !entered) setEntered(true);
  if (status === "welcome" && entered) setEntered(false);
  useEffect(() => { clearExports(); }, []);
  useEffect(() => { if (status === "welcome") setTab("home", "bills"); }, [status]);
  if (!fontsLoaded) return null;
  const inside = status === "open" || (status === "locked" && entered);
  return <View style={{ flex: 1, backgroundColor: colors.canvas }}>
    <StatusBar style="dark" />
    {inside || status === "welcome" ? <View style={{ flex: 1 }} importantForAccessibility={status === "locked" ? "no-hide-descendants" : "auto"} accessibilityElementsHidden={status === "locked"}>
      <View style={{ flex: 1 }} aria-hidden={covered} importantForAccessibility={covered ? "no-hide-descendants" : "auto"} accessibilityElementsHidden={covered}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, ...stackTransition(reduced) }}>
        <Stack.Screen name="index" options={{ animation: "fade" }} />
        <Stack.Protected guard={inside}>
          <Stack.Screen name="home" options={{ animation: "fade", gestureEnabled: false }} />
          {["account", "activity", "backup", "bill", "budget", "categories", "check-in", "edit-account", "edit-bill", "entry", "goal", "income", "messages", "pay", "profile", "record", "restore", "review", "settings", "sort"].map((name) => <Stack.Screen key={name} name={name} />)}
        </Stack.Protected>
      </Stack></View>
      <SheetHost />
      <ToastHost />
    </View> : null}
    {status === "loading" ? <PageSkeleton shape="home" /> : null}
    {status === "error" ? <StorageProblem /> : null}
    {status === "locked" ? <LockScreen /> : null}
    {splash ? <AppSplash onFinish={() => setSplash(false)} /> : null}
  </View>;
}

export default function RootLayout() {
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><AppStoreProvider><KeyboardSpace><Root /></KeyboardSpace></AppStoreProvider></SafeAreaProvider></GestureHandlerRootView>;
}
