import React, { createContext, use, useState } from "react";
import {
  ActivityIndicator, Platform, Pressable, StyleSheet, Text as RNText, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, withTiming } from "react-native-reanimated";
import { formatAmountInput } from "../../lib/finance";
import { tap } from "../../lib/haptics";
import { cardShadow, colors, font, gutter, radius, tabular } from "../../lib/theme";

export type IconName = keyof typeof Ionicons.glyphMap;
export const Icon = ({ name, size = 20, color = colors.ink }: { name: IconName; size?: number; color?: string }) =>
  <Ionicons name={name} size={size} color={color} />;

const text = StyleSheet.create({
  display: { fontFamily: font.bold, fontSize: 32, lineHeight: 38, letterSpacing: -1, color: colors.ink },
  title: { fontFamily: font.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.6, color: colors.ink },
  heading: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, letterSpacing: -0.35, color: colors.ink },
  row: { fontFamily: font.medium, fontSize: 14, lineHeight: 19, letterSpacing: -0.25, color: colors.ink },
  body: { fontFamily: font.regular, fontSize: 13.5, lineHeight: 20, letterSpacing: -0.15, color: colors.muted },
  label: { fontFamily: font.medium, fontSize: 13, lineHeight: 18, letterSpacing: -0.2, color: colors.body },
  meta: { fontFamily: font.regular, fontSize: 12, lineHeight: 16, letterSpacing: -0.1, color: colors.muted },
  tag: { fontFamily: font.medium, fontSize: 11, lineHeight: 14, letterSpacing: -0.05, color: colors.muted },
});
type Variant = keyof typeof text;

/** `fit` is how many characters the space holds at full size. Longer text shrinks, so an amount is never cut off. */
export function T({ v = "body", color, bold, num, center, fit, style, ...rest }: TextProps & { v?: Variant; color?: string; bold?: boolean; num?: boolean; center?: boolean; fit?: number }) {
  const length = fit ? React.Children.toArray(rest.children).join("").length : 0;
  return <RNText allowFontScaling={false} {...rest} style={[text[v], styles.metrics, bold && { fontFamily: font.semibold }, num && tabular, color ? { color } : null, center && { textAlign: "center" }, style, fit && length > fit ? { fontSize: Math.max(9, (text[v].fontSize * fit) / length) } : null]} />;
}

export function Press({ style, dim = 0.6, haptic, onPress, ...rest }: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle>; dim?: number; haptic?: boolean }) {
  return <Pressable accessibilityRole="button" {...rest} onPress={onPress && ((event) => { if (haptic) tap(); onPress(event); })}
    style={({ pressed }) => [style, pressed && { opacity: dim }, rest.disabled && { opacity: 0.45 }]} />;
}

/** Staggered entrance for the blocks of a page. */
export function Rise({ index = 0, children, style }: { index?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  if (reduced || Platform.OS === "web") return <View style={style}>{children}</View>;
  return <Animated.View style={style} entering={FadeInDown.duration(300).delay(Math.min(index, 6) * 35).easing(Easing.out(Easing.cubic)).withInitialValues({ transform: [{ translateY: 12 }] })}>{children}</Animated.View>;
}

/** True inside a white page body, where cards are outlined because a shadow alone would not show. */
export const OnWhite = createContext(false);

export const Card = ({ children, style, padded }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) =>
  <View style={[styles.card, use(OnWhite) && styles.outlined, padded && { padding: 16 }, style]}>{children}</View>;

export function Section({ title, action, onAction, children, index, style }: {
  title?: string; action?: string; onAction?: () => void; children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle>;
}) {
  return <Rise index={index} style={[{ paddingHorizontal: gutter, marginTop: 22 }, style]}>
    {title ? <View style={styles.sectionHead}>
      <T v="heading" accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
      {action ? <Press onPress={onAction} hitSlop={12}><T v="label" color={colors.primary}>{action}</T></Press> : null}
    </View> : null}
    {children}
  </Rise>;
}

export function IconTile({ name, color = colors.primary, tint = colors.primaryTint, size = 40, square }: { name: IconName; color?: string; tint?: string; size?: number; square?: boolean }) {
  return <View style={{ width: size, height: size, borderRadius: square ? size * 0.32 : size / 2, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
    <Icon name={name} size={Math.round(size * 0.48)} color={color} />
  </View>;
}

export function Row({ left, icon, title, detail, right, value, valueColor, valueDetail, onPress, last, chevron, danger, lines = 1 }: {
  left?: React.ReactNode; icon?: IconName; title: string; detail?: string; right?: React.ReactNode; value?: string; valueColor?: string; valueDetail?: string;
  onPress?: () => void; last?: boolean; chevron?: boolean; danger?: boolean; lines?: number;
}) {
  const content = <>
    {left ?? (icon ? <IconTile name={icon} size={36} color={danger ? colors.danger : colors.primary} tint={danger ? colors.dangerTint : colors.primaryTint} /> : null)}
    <View style={[styles.rowBody, !last && styles.rowLine]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="row" numberOfLines={lines} color={danger ? colors.danger : undefined}>{title}</T>
        {detail ? <T v="meta" numberOfLines={lines > 1 ? 3 : 1} style={{ marginTop: 1 }}>{detail}</T> : null}
      </View>
      {value ? <View style={{ alignItems: "flex-end", flexShrink: 0 }}>
        <T v="row" num color={valueColor}>{value}</T>
        {valueDetail ? <T v="meta" style={{ marginTop: 1 }}>{valueDetail}</T> : null}
      </View> : null}
      {right}
      {chevron ? <Icon name="chevron-forward" size={16} color={colors.chevron} /> : null}
    </View>
  </>;
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill }]}>{content}</Pressable>;
}

export function Button({ label, onPress, kind = "primary", icon, disabled, busy, small, style }: {
  label: string; onPress?: () => void; kind?: "primary" | "soft" | "plain" | "danger"; icon?: IconName; disabled?: boolean; busy?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const ink = kind === "primary" || kind === "danger" ? colors.white : colors.primary;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy}
    onPress={() => { tap(); onPress?.(); }}
    style={({ pressed }) => [styles.button, small && { minHeight: 40, paddingHorizontal: 14 }, kind === "primary" && { backgroundColor: pressed ? colors.primaryDark : colors.primary },
      kind === "soft" && { backgroundColor: colors.primaryTint, opacity: pressed ? 0.7 : 1 }, kind === "plain" && { opacity: pressed ? 0.5 : 1 },
      kind === "danger" && { backgroundColor: colors.danger, opacity: pressed ? 0.8 : 1 }, disabled && { opacity: 0.45 }, style]}>
    {busy ? <ActivityIndicator size="small" color={ink} /> : icon ? <Icon name={icon} size={small ? 16 : 18} color={ink} /> : null}
    <T v="row" color={ink} numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: small ? 13 : 15 }}>{label}</T>
  </Pressable>;
}

export const IconButton = ({ name, label, onPress, color = colors.ink, dot }: { name: IconName; label: string; onPress: () => void; color?: string; dot?: boolean }) =>
  <Press accessibilityLabel={label} onPress={onPress} hitSlop={4} style={styles.iconButton}>
    <Icon name={name} size={21} color={color} />
    {dot ? <View style={styles.dot} /> : null}
  </Press>;

export type Tone = "neutral" | "blue" | "green" | "amber" | "red";
const tones: Record<Tone, [string, string]> = {
  neutral: [colors.fill, colors.muted], blue: [colors.primaryTint, colors.primaryDark], green: [colors.successTint, colors.success],
  amber: [colors.warningTint, colors.warning], red: [colors.dangerTint, colors.danger],
};
export const Pill = ({ label, tone = "neutral" }: { label: string; tone?: Tone }) =>
  <View style={[styles.pill, { backgroundColor: tones[tone][0] }]}><T v="tag" color={tones[tone][1]}>{label}</T></View>;

export function Notice({ message, tone = "red", icon }: { message?: string; tone?: Tone; icon?: IconName }) {
  if (!message) return null;
  return <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: tones[tone][0] }]}>
    <Icon name={icon ?? (tone === "green" ? "checkmark-circle" : tone === "red" ? "alert-circle" : "information-circle")} size={18} color={tones[tone][1]} />
    <T v="label" color={tones[tone][1]} style={{ flex: 1, fontFamily: font.regular }}>{message}</T>
  </View>;
}

export function Chip({ label, on, onPress, count }: { label: string; on: boolean; onPress: () => void; count?: number }) {
  return <Press haptic onPress={onPress} accessibilityState={{ selected: on }} dim={0.75} style={[styles.chip, on && { backgroundColor: colors.ink }]}>
    <T v="label" color={on ? colors.white : colors.body}>{label}</T>
    {count ? <T v="tag" num color={on ? "rgba(255,255,255,0.75)" : colors.faint}>{count}</T> : null}
  </Press>;
}

export function Segments<K extends string>({ items, value, onChange, onDark }: { items: { key: K; label: string }[]; value: K; onChange: (key: K) => void; onDark?: boolean }) {
  return <View accessibilityRole="tablist" style={[styles.segments, onDark && { backgroundColor: "rgba(255,255,255,0.14)" }]}>
    {items.map(({ key, label }) => {
      const on = key === value;
      return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => { if (!on) { tap(); onChange(key); } }}
        style={[styles.segment, on && (onDark ? { backgroundColor: "rgba(255,255,255,0.95)" } : styles.segmentOn)]}>
        <T v="label" numberOfLines={1} color={on ? (onDark ? colors.primaryDark : colors.ink) : onDark ? "rgba(255,255,255,0.85)" : colors.muted} style={on && { fontFamily: font.semibold }}>{label}</T>
      </Pressable>;
    })}
  </View>;
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (value: boolean) => void; label: string }) {
  const track = useAnimatedStyle(() => ({ backgroundColor: withTiming(value ? colors.primary : colors.lineStrong, { duration: 160 }) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(value ? 18 : 0, { duration: 160 }) }] }));
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} aria-checked={value} hitSlop={10} onPress={() => { tap(); onChange(!value); }}>
    <Animated.View style={[styles.track, track]}><Animated.View style={[styles.knob, knob]} /></Animated.View>
  </Pressable>;
}

export function Bar({ share, color = colors.primary, height = 6 }: { share: number; color?: string; height?: number }) {
  return <View style={{ height, borderRadius: height, backgroundColor: colors.fill, overflow: "hidden" }}>
    <View style={{ width: `${Math.max(0, Math.min(1, share)) * 100}%`, height, borderRadius: height, backgroundColor: color }} />
  </View>;
}

export function Empty({ icon, title, detail, action, onAction }: { icon: IconName; title: string; detail: string; action?: string; onAction?: () => void }) {
  return <View style={{ alignItems: "center", paddingVertical: 28, paddingHorizontal: 24, gap: 6 }}>
    <IconTile name={icon} size={52} />
    <T v="heading" center style={{ marginTop: 8 }}>{title}</T>
    <T center>{detail}</T>
    {action ? <Button small kind="soft" label={action} onPress={onAction} style={{ marginTop: 10 }} /> : null}
  </View>;
}

const Label = ({ label, optional }: { label: string; optional?: boolean }) =>
  <T v="label" style={{ marginBottom: 6 }}>{label}{optional ? <T v="meta" color={colors.faint}>  Optional</T> : null}</T>;

export function Field({ label, optional, hint, error, icon, secure, style, ...input }: TextInputProps & { label?: string; optional?: boolean; hint?: string; error?: string; icon?: IconName; secure?: boolean }) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secure));
  return <View>
    {label ? <Label label={label} optional={optional} /> : null}
    <View style={[styles.field, input.multiline && { minHeight: 84, alignItems: "flex-start", paddingTop: 12 }, focused && styles.fieldOn, error ? { borderColor: colors.danger } : null]}>
      {icon ? <Icon name={icon} size={18} color={focused ? colors.primary : colors.faint} /> : null}
      <TextInput allowFontScaling={false} accessibilityLabel={label ?? input.placeholder} placeholderTextColor={colors.faint} {...input} secureTextEntry={hidden}
        autoCapitalize={secure ? "none" : input.autoCapitalize} autoCorrect={secure ? false : input.autoCorrect}
        onFocus={(event) => { setFocused(true); input.onFocus?.(event); }} onBlur={(event) => { setFocused(false); input.onBlur?.(event); }}
        style={[styles.input, input.multiline && { textAlignVertical: "top", minHeight: 60 }, style]} />
      {secure ? <Press accessibilityLabel={hidden ? "Show password" : "Hide password"} hitSlop={12} onPress={() => setHidden(!hidden)}><Icon name={hidden ? "eye-outline" : "eye-off-outline"} size={19} color={colors.faint} /></Press> : null}
    </View>
    {error ? <T v="meta" color={colors.danger} style={{ marginTop: 5 }}>{error}</T> : hint ? <T v="meta" style={{ marginTop: 5 }}>{hint}</T> : null}
  </View>;
}

export const AmountField = ({ value, onChange, ...rest }: { value: string; onChange: (value: string) => void; label: string; hint?: string; optional?: boolean; placeholder?: string }) =>
  <View><Field {...rest} value={value} onChangeText={(next) => onChange(formatAmountInput(next))} keyboardType="decimal-pad" placeholder={rest.placeholder ?? "0"} style={tabular} /></View>;

/** The large amount at the top of a money form. */
export function BigAmount({ value, onChange, autoFocus, color = colors.ink, label = "Amount" }: { value: string; onChange: (value: string) => void; autoFocus?: boolean; color?: string; label?: string }) {
  const size = value.length > 12 ? 28 : value.length > 9 ? 34 : 42;
  return <View style={{ alignItems: "center", paddingVertical: 14 }}>
    <T v="meta">{label}</T>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 4 }}>
      <T v="heading" color={colors.faint} style={{ marginRight: 8 }}>KES</T>
      <TextInput allowFontScaling={false} accessibilityLabel={label} autoFocus={autoFocus} value={value} onChangeText={(next) => onChange(formatAmountInput(next))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.lineStrong}
        maxLength={18} style={[styles.metrics, tabular, styles.big, { color, fontSize: size, width: Math.max(60, (value.length || 1) * size * 0.62 + 16) }]} />
    </View>
  </View>;
}

/** Looks like a field and opens a picker. */
export function Picker({ label, optional, value, placeholder = "Choose", left, onPress, icon = "chevron-down" }: { label?: string; optional?: boolean; value?: string; placeholder?: string; left?: React.ReactNode; onPress: () => void; icon?: IconName }) {
  return <View>
    {label ? <Label label={label} optional={optional} /> : null}
    <Press accessibilityLabel={(label ? label + ": " : "") + (value ?? placeholder)} onPress={onPress} dim={0.8} style={styles.field}>
      {left}
      <T v="row" numberOfLines={1} color={value ? colors.ink : colors.faint} style={{ flex: 1, fontFamily: value ? font.medium : font.regular }}>{value ?? placeholder}</T>
      <Icon name={icon} size={16} color={colors.faint} />
    </Press>
  </View>;
}

const web = Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as TextStyle) : null;
const styles = StyleSheet.create({
  metrics: Platform.OS === "android" ? { includeFontPadding: false } : {},
  card: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: "hidden", ...cardShadow },
  outlined: { borderWidth: 1, borderColor: colors.line, boxShadow: "0 2px 10px rgba(10,20,48,0.035)" },
  sectionHead: { flexDirection: "row", alignItems: "center", marginBottom: 10, minHeight: 24 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 14 },
  rowBody: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 62, paddingVertical: 10, paddingRight: 14 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.lineStrong },
  button: { minHeight: 50, borderRadius: radius.md, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 18 },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: "#E5484D", borderWidth: 1.5, borderColor: colors.canvas },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, alignSelf: "flex-start" },
  notice: { flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.md },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 13, borderRadius: 17, backgroundColor: colors.white, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.lineStrong },
  segments: { flexDirection: "row", padding: 3, borderRadius: 13, backgroundColor: "#E8ECF2" },
  segment: { flex: 1, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segmentOn: { backgroundColor: colors.white, boxShadow: "0 1px 3px rgba(10,20,48,0.12)" },
  track: { width: 46, height: 28, borderRadius: 14, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white, boxShadow: "0 1px 2px rgba(10,20,48,0.2)" },
  field: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  fieldOn: { borderColor: colors.primary },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, fontFamily: font.medium, fontSize: 15, letterSpacing: -0.2, color: colors.ink, ...web, ...(Platform.OS === "android" ? { includeFontPadding: false } : {}) },
  big: { fontFamily: font.bold, letterSpacing: -1, textAlign: "left", padding: 0, height: 56, ...web },
});
