import "../global.css";
import "../lib/applyAppFonts";
import React, { useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GOOGLE_SANS_FLEX_9PT } from "../constants/typography";
import { AppSplash } from "../components/brand/AppSplash";
import { AppStoreProvider } from "../lib/AppStore";

SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const [fontsLoaded] = useFonts(GOOGLE_SANS_FLEX_9PT);
  const [splashVisible, setSplashVisible] = useState(true);

  if (!fontsLoaded) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="home" options={{ gestureEnabled: false }} />
        <Stack.Screen
          name="add-account"
          options={{ animation: "slide_from_right" }}
        />
      </Stack>
      {splashVisible ? (
        <AppSplash onFinish={() => setSplashVisible(false)} />
      ) : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppStoreProvider>
        <RootLayoutNav />
      </AppStoreProvider>
    </SafeAreaProvider>
  );
}
