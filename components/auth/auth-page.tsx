import React, { useRef } from "react";
import { ScrollView, View, useWindowDimensions, type ScrollViewInstance } from "react-native";
import { StatusBar } from "expo-status-bar";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../../lib/theme";
import { OnWhite } from "../ui/kit";
import { KeyboardRoom, useReveal } from "../ui/keyboard";

/**
 * The page behind login, sign-up and restore: a white card in the middle of the screen, on brand blue.
 *
 * When a field is tapped the card first moves to the middle of what the keyboard will leave free, and then the keyboard opens.
 * Everything around the card is blue, so no blank white area can show.
 */
export function AuthPage({ children, gap = 10 }: { children: React.ReactNode; gap?: number }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const edge = Math.max(insets.top, insets.bottom) + 12;
  const scroller = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  useReveal(scroller, offset);
  // The keyboard may shrink the window. The background keeps its full size.
  const tallest = useRef(0);
  tallest.current = Math.max(tallest.current, height + insets.top + insets.bottom);
  const h = tallest.current;
  return <View style={{ flex: 1, backgroundColor: colors.primary, overflow: "hidden" }}>
    <StatusBar style="light" />
    <Svg pointerEvents="none" style={{ position: "absolute", top: 0, left: 0 }} width={width} height={h}>
      <Defs>
        <LinearGradient id="auth-blue" x1="0" y1="0" x2="0" y2="1"><Stop offset="0.35" stopColor="#1463F3" /><Stop offset="1" stopColor="#0A3FB5" /></LinearGradient>
        <LinearGradient id="auth-facet" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#5CC4FF" stopOpacity={0.34} /><Stop offset="1" stopColor="#5CC4FF" stopOpacity={0.04} /></LinearGradient>
      </Defs>
      <Rect width={width} height={h} fill="url(#auth-blue)" />
      {[0.66, 0.8, 0.94, 0.02].map((at, index) => <Path key={at} fill="url(#auth-facet)" opacity={1 - (index % 3) * 0.25}
        d={`M0 ${h * at + width * 0.3} L${width * (1 - (index % 3) * 0.2)} ${h * at} v${h * 0.085} L0 ${h * at + width * 0.3 + h * 0.085} Z`} />)}
    </Svg>
    <ScrollView ref={scroller} style={{ flex: 1 }} bounces={false} overScrollMode="never" onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingVertical: edge, paddingHorizontal: 16 }}>
      <View testID="auth-panel" style={{ backgroundColor: colors.white, borderRadius: 26, width: "100%", maxWidth: 440, alignSelf: "center", paddingVertical: 24, paddingHorizontal: 18, elevation: 8, shadowColor: "#062A7A", shadowOpacity: 0.28, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } }}>
        <OnWhite value={true}><View style={{ gap }}>{children}</View></OnWhite>
      </View>
    </ScrollView>
    <KeyboardRoom />
  </View>;
}
