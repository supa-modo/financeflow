import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, Platform, StyleSheet } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { Text } from "../Text";

const logo = require("../../assets/images/logo_vertical.png");

const LOGO_WIDTH = 200;
const LOGO_ASPECT = 1028 / 896;

type AppSplashProps = {
  onFinish: () => void;
};

export function AppSplash({ onFinish }: AppSplashProps) {
  const screen = useRef(new Animated.Value(1)).current;
  const intro = useRef(new Animated.Value(0)).current;
  const hidNative = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const useNativeDriver = Platform.OS !== "web";
    const animation = Animated.sequence([
      Animated.timing(intro, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      }),
      Animated.delay(760),
      Animated.timing(screen, {
        toValue: 0,
        duration: 460,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver,
      }),
    ]);

    animation.start(({ finished }) => {
      if (finished) onFinishRef.current();
    });

    return () => animation.stop();
  }, [intro, screen]);

  function hideNativeSplash() {
    if (hidNative.current) return;
    hidNative.current = true;
    void SplashScreen.hideAsync();
  }

  return (
    <Animated.View
      pointerEvents="auto"
      onLayout={hideNativeSplash}
      style={[styles.screen, { opacity: screen }]}
    >
      <Animated.View
        style={{
          alignItems: "center",
          opacity: intro,
          transform: [
            {
              translateY: intro.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
            {
              scale: intro.interpolate({
                inputRange: [0, 1],
                outputRange: [0.96, 1],
              }),
            },
          ],
        }}
      >
        <Image
          source={logo}
          resizeMode="contain"
          accessibilityLabel="FinanceFlow"
          style={styles.logo}
        />
      </Animated.View>
     
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  logo: {
    width: LOGO_WIDTH,
    height: LOGO_WIDTH / LOGO_ASPECT,
  },
  footer: {
    position: "absolute",
    bottom: 56,
  },
  footerText: {
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.2,
    color: "#98A2B3",
    fontFamily: "GoogleSansFlex-Medium",
  },
});
