import { Platform, type TextStyle, type ViewStyle } from "react-native";
import type { NativeStackNavigationOptions } from "expo-router";
import { FONT_KEYS } from "../constants/typography";

/** Blue is for actions and the balance card. Green, amber and red mark real states and always sit beside a word. */
export const colors = {
  primary: "#0B5FF0", primaryDark: "#0A47C2", primaryTint: "#EBF2FF", hero: "#0A47C2", primarySoft: "#F4F8FF",
  ink: "#0A1430", body: "#2B364D", muted: "#5E6778", faint: "#8A94A6", chevron: "#B6BDC9",
  canvas: "#F5F7FA", white: "#FFFFFF", fill: "#F1F3F7", line: "#E9ECF1", lineStrong: "#D3D9E3",
  success: "#067647", successTint: "#E7F8EF", warning: "#935008", warningTint: "#FFF5E5", danger: "#B42318", dangerTint: "#FEF1F0",
  backdrop: "rgba(10, 20, 48, 0.45)",
} as const;

export const font = FONT_KEYS;
export const gutter = 18;
export const radius = { sm: 10, md: 14, lg: 18, xl: 22, sheet: 26 } as const;
/** Equal-width digits keep amounts lined up in lists. */
export const tabular: TextStyle = { fontVariant: ["tabular-nums"] };
export const cardShadow: ViewStyle = { boxShadow: "0 1px 2px rgba(10,20,48,0.04), 0 4px 14px rgba(10,20,48,0.04)" };

/** Same push and pop as the Clin-Grow app: quick, and going back plays the exact reverse. */
export function stackTransition(reduceMotion: boolean): NativeStackNavigationOptions {
  if (reduceMotion || Platform.OS === "web") return { animation: "none" };
  if (Platform.OS === "android") return { animation: "ios_from_right" };
  return { animation: "default", gestureEnabled: true, fullScreenGestureEnabled: true };
}
