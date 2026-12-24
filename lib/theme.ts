import { Platform, type TextStyle, type ViewStyle } from "react-native";
import type { NativeStackNavigationOptions } from "expo-router";
import { FONT_KEYS } from "../constants/typography";

/** Blue is for actions and the top of each page. Green, amber and red mark real states and always sit beside a word. */
export const colors = {
  primary: "#0B5FF0", primaryDark: "#0A47C2", primaryTint: "#E6EFFF", hero: "#0A47C2", primarySoft: "#EEF4FF",
  ink: "#111827", body: "#374151", muted: "#667085", faint: "#8B95A7", chevron: "#B4BCC9",
  /** Page behind white groups, and the groups themselves when the page is white. */
  canvas: "#F2F5FA", tonal: "#F4F6FB", white: "#FFFFFF", fill: "#E9EDF4", line: "#E8ECF3", lineStrong: "#D5DBE6",
  success: "#067647", successTint: "#E4F7ED", warning: "#935008", warningTint: "#FFF3DF", danger: "#B42318", dangerTint: "#FDECEA",
  backdrop: "rgba(12, 18, 34, 0.42)",
} as const;

export const font = FONT_KEYS;
export const gutter = 16;
/** Groups have large outer corners and small inner ones, so a list reads as one object. */
export const radius = { cell: 4, sm: 8, md: 12, lg: 16, sheet: 22 } as const;
/** Equal-width digits keep amounts lined up in lists. */
export const tabular: TextStyle = { fontVariant: ["tabular-nums"] };
export const floatShadow: ViewStyle = { boxShadow: "0 6px 20px rgba(13,30,76,0.10), 0 1px 3px rgba(13,30,76,0.06)" };

/** Same push and pop as the Clin-Grow app: quick, and going back plays the exact reverse. */
export function stackTransition(reduceMotion: boolean): NativeStackNavigationOptions {
  if (reduceMotion || Platform.OS === "web") return { animation: "none" };
  if (Platform.OS === "android") return { animation: "ios_from_right" };
  return { animation: "default", gestureEnabled: true, fullScreenGestureEnabled: true };
}
