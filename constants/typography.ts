import { StyleProp, StyleSheet, TextStyle } from "react-native";

/** Google Sans Flex, 9pt optical size. Weight lives in the file, not in fontWeight. */
export const FONT_KEYS = {
  thin: "GoogleSansFlex-Thin",
  extralight: "GoogleSansFlex-ExtraLight",
  light: "GoogleSansFlex-Light",
  regular: "GoogleSansFlex-Regular",
  medium: "GoogleSansFlex-Medium",
  semibold: "GoogleSansFlex-SemiBold",
  bold: "GoogleSansFlex-Bold",
  extrabold: "GoogleSansFlex-ExtraBold",
  black: "GoogleSansFlex-Black",
} as const;

export const APP_FONT_FAMILY = FONT_KEYS.regular;

const LOADED_FAMILIES = new Set<string>(Object.values(FONT_KEYS));

export const GOOGLE_SANS_FLEX_9PT = {
  [FONT_KEYS.thin]: require("../assets/fonts/GoogleSansFlex_9pt-Thin.ttf"),
  [FONT_KEYS.extralight]: require("../assets/fonts/GoogleSansFlex_9pt-ExtraLight.ttf"),
  [FONT_KEYS.light]: require("../assets/fonts/GoogleSansFlex_9pt-Light.ttf"),
  [FONT_KEYS.regular]: require("../assets/fonts/GoogleSansFlex_9pt-Regular.ttf"),
  [FONT_KEYS.medium]: require("../assets/fonts/GoogleSansFlex_9pt-Medium.ttf"),
  [FONT_KEYS.semibold]: require("../assets/fonts/GoogleSansFlex_9pt-SemiBold.ttf"),
  [FONT_KEYS.bold]: require("../assets/fonts/GoogleSansFlex_9pt-Bold.ttf"),
  [FONT_KEYS.extrabold]: require("../assets/fonts/GoogleSansFlex_9pt-ExtraBold.ttf"),
  [FONT_KEYS.black]: require("../assets/fonts/GoogleSansFlex_9pt-Black.ttf"),
} as const;

function parseFontWeight(weight: TextStyle["fontWeight"]): number {
  if (weight == null || weight === "normal") return 400;
  if (weight === "bold") return 700;
  if (typeof weight === "number") return weight;
  const parsed = parseInt(String(weight), 10);
  return Number.isNaN(parsed) ? 400 : parsed;
}

export function appFontFamilyForNumericWeight(weight: number): string {
  if (weight < 150) return FONT_KEYS.thin;
  if (weight < 250) return FONT_KEYS.extralight;
  if (weight < 350) return FONT_KEYS.light;
  if (weight < 450) return FONT_KEYS.regular;
  if (weight < 550) return FONT_KEYS.medium;
  if (weight < 650) return FONT_KEYS.semibold;
  if (weight < 750) return FONT_KEYS.bold;
  if (weight < 850) return FONT_KEYS.extrabold;
  return FONT_KEYS.black;
}

function readFamily(fontFamily: TextStyle["fontFamily"]): string | undefined {
  return typeof fontFamily === "string" ? fontFamily : undefined;
}

const WEIGHT_CLASS: Record<string, number> = {
  "font-thin": 100,
  "font-extralight": 200,
  "font-light": 300,
  "font-normal": 400,
  "font-medium": 500,
  "font-semibold": 600,
  "font-bold": 700,
  "font-extrabold": 800,
  "font-black": 900,
};

function classNamesFromStyle(style: StyleProp<TextStyle> | null | undefined): string {
  const chunks: string[] = [];
  const visit = (value: unknown): void => {
    if (value == null || value === false || typeof value === "number") return;
    if (typeof value === "string") {
      chunks.push(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (typeof value === "object") {
      for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
        if (key === "$$css") continue;
        if (typeof nested === "string" && (nested.includes("font-") || key.includes("font-"))) {
          chunks.push(nested.includes("font-") ? nested : key);
        }
      }
    }
  };
  visit(style);
  return chunks.join(" ");
}

/** NativeWind keeps weight utilities on className. Read the last one. */
export function fontWeightFromClassName(className: unknown): TextStyle["fontWeight"] | undefined {
  if (typeof className !== "string") return undefined;
  let weight: number | undefined;
  for (const token of className.split(/\s+/)) {
    const mapped = WEIGHT_CLASS[token];
    if (mapped != null) weight = mapped;
  }
  return weight == null ? undefined : (String(weight) as TextStyle["fontWeight"]);
}

/**
 * Maps a text style onto a loaded 9pt file and clears synthetic fontWeight.
 * Leaves icon fonts and any non-app family untouched.
 */
export function appTextTypographyOverrides(
  style: StyleProp<TextStyle> | null | undefined
): TextStyle {
  if (style == null || style === false) {
    return { fontFamily: FONT_KEYS.regular, fontWeight: "400" };
  }

  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const family = readFamily(flat.fontFamily);

  if (family && !LOADED_FAMILIES.has(family)) {
    return {};
  }

  const classWeight = fontWeightFromClassName(classNamesFromStyle(style));
  const weight =
    classWeight != null ? parseFontWeight(classWeight) : parseFontWeight(flat.fontWeight);
  const alreadyMapped =
    classWeight == null &&
    family != null &&
    LOADED_FAMILIES.has(family) &&
    (flat.fontWeight == null || weight === 400);

  return {
    fontFamily: alreadyMapped ? family : appFontFamilyForNumericWeight(weight),
    fontWeight: "400",
  };
}
