import "../global.css";
import "../lib/applyAppFonts";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack, useRootNavigationState, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GOOGLE_SANS_FLEX_9PT } from "../constants/typography";
import { AppSplash } from "../components/brand/AppSplash";
import { StorageRecovery } from "../components/finance/storage-recovery";
import { AppStoreProvider, useAppStore } from "../lib/AppStore";

void SplashScreen.preventAutoHideAsync();

const sheetOptions = { presentation: "transparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } } as const;

export const unstable_settings = { initialRouteName: "index" };

function RootLayoutNav() {
  const [fontsLoaded] = useFonts(GOOGLE_SANS_FLEX_9PT);
  const [splashVisible, setSplashVisible] = useState(true);
  const { ready, storageError, signedIn, recoveryComplete, clearRecovery } = useAppStore();
  const router = useRouter();
  const nav = useRootNavigationState();
  useEffect(() => {
    if (ready && recoveryComplete && nav?.key) {
      router.replace("/home");
      clearRecovery();
    }
  }, [ready, recoveryComplete, nav?.key, router, clearRecovery]);

  if (!fontsLoaded) return null;

  return <>
    <StatusBar style="dark" />
    {ready ? <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="home" options={{ gestureEnabled: false }} />
        <Stack.Screen name="accounts" />
        <Stack.Screen name="account" />
        <Stack.Screen name="add-account" options={{ animation: "slide_from_right" }} />
        <Stack.Screen name="activity" />
        <Stack.Screen name="activity-detail" />
        <Stack.Screen name="bills" />
        <Stack.Screen name="bill" />
        <Stack.Screen name="edit-bill" />
        <Stack.Screen name="insights" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="backup" />
        <Stack.Screen name="reminders" />
        <Stack.Screen name="update-balance" options={sheetOptions} />
        <Stack.Screen name="record-activity" options={sheetOptions} />
        <Stack.Screen name="transfer" options={sheetOptions} />
        <Stack.Screen name="pay-bill" options={sheetOptions} />
      </Stack.Protected>
    </Stack> : storageError ? <StorageRecovery /> : <View className="flex-1 justify-center bg-white">
      <ActivityIndicator color="#0A66FF" />
    </View>}
    {splashVisible ? <AppSplash onFinish={() => setSplashVisible(false)} /> : null}
  </>;
}

export default function RootLayout() {
  return <SafeAreaProvider><AppStoreProvider><RootLayoutNav /></AppStoreProvider></SafeAreaProvider>;
}
