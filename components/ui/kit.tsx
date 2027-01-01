import React, { createContext, use, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { formatAmountInput } from "../../lib/finance";
import { roomFirst } from "../../lib/keyboard";
import { colors, font, gutter, radius, tabular } from "../../lib/theme";
import { typeIn, useKeyboard, type Input } from "./keyboard";

export type IconName = keyof typeof Ionicons.glyphMap;
export const Icon = ({
  name,
  size = 18,
  color = colors.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) => <Ionicons name={name} size={size} color={color} />;

/** Normal text is 11, inputs are 12 and headers stop at 14. Only `display`, for a balance, is larger. */
const text = StyleSheet.create({
  display: {
    fontFamily: font.semibold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.7,
    color: colors.ink,
  },
  title: {
    fontFamily: font.semibold,
    fontSize: 14,
    lineHeight: 19,
    letterSpacing: -0.2,
    color: colors.ink,
  },
  heading: {
    fontFamily: font.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: -0.1,
    color: colors.ink,
  },
  row: {
    fontFamily: font.medium,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: -0.05,
    color: colors.ink,
  },
  body: {
    fontFamily: font.regular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.muted,
  },
  label: {
    fontFamily: font.medium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.body,
  },
  meta: {
    fontFamily: font.regular,
    fontSize: 10,
    lineHeight: 13.5,
    color: colors.muted,
  },
  tag: {
    fontFamily: font.medium,
    fontSize: 9.5,
    lineHeight: 12.5,
    color: colors.muted,
  },
});
type Variant = keyof typeof text;

/** `fit` is how many characters the space holds at full size. Longer text shrinks, so an amount is never cut off. */
export function T({
  v = "body",
  color,
  bold,
  num,
  center,
  fit,
  style,
  ...rest
}: TextProps & {
  v?: Variant;
  color?: string;
  bold?: boolean;
  num?: boolean;
  center?: boolean;
  fit?: number;
}) {
  const length = fit
    ? React.Children.toArray(rest.children).join("").length
    : 0;
  return (
    <RNText
      allowFontScaling={false}
      {...rest}
      style={[
        text[v],
        styles.metrics,
        bold && { fontFamily: font.semibold },
        num && tabular,
        color ? { color } : null,
        center && { textAlign: "center" },
        style,
        fit && length > fit
          ? { fontSize: Math.max(8.5, (text[v].fontSize * fit) / length) }
          : null,
      ]}
    />
  );
}

const Pushable = Animated.createAnimatedComponent(Pressable);
/** Settles slightly under the finger, then springs back. */
export function Press({
  style,
  dim = 0.7,
  onPressIn,
  onPressOut,
  ...rest
}: Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  dim?: number;
}) {
  const down = useSharedValue(0);
  const motion = useAnimatedStyle(() => ({
    opacity: 1 - down.value * (1 - dim),
    transform: [{ scale: 1 - down.value * 0.03 }],
  }));
  return (
    <Pushable
      accessibilityRole="button"
      {...rest}
      onPressIn={(event) => {
        down.value = withTiming(1, { duration: 70 });
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        down.value = withTiming(0, { duration: 180 });
        onPressOut?.(event);
      }}
      style={[style, motion, rest.disabled && { opacity: 0.4 }]}
    />
  );
}

/** Staggered entrance for the blocks of a page. */
export function Rise({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  if (reduced || Platform.OS === "web")
    return <View style={style}>{children}</View>;
  return (
    <Animated.View
      style={style}
      entering={FadeInDown.duration(260)
        .delay(Math.min(index, 6) * 28)
        .easing(Easing.out(Easing.cubic))
        .withInitialValues({ transform: [{ translateY: 8 }] })}
    >
      {children}
    </Animated.View>
  );
}

/** True inside a white page body or a sheet, where groups are tinted instead of white. */
export const OnWhite = createContext(false);
export const useSurface = () => (use(OnWhite) ? colors.tonal : colors.white);

/** A group. Rows and fields inside it sit two pixels apart. `padded` makes one plain panel instead. */
export function Card({
  children,
  style,
  padded,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const surface = useSurface();
  return (
    <View
      style={[
        styles.card,
        padded && { padding: 14, backgroundColor: surface },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Free-form content inside a group of rows. */
export const Cell = ({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) => (
  <View style={[styles.cell, { backgroundColor: useSurface() }, style]}>
    {children}
  </View>
);

export function Section({
  title,
  action,
  onAction,
  children,
  index,
  style,
}: {
  title?: string;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Rise
      index={index}
      style={[{ paddingHorizontal: gutter, marginTop: 20 }, style]}
    >
      {title ? (
        <View style={styles.sectionHead}>
          <T v="heading" accessibilityRole="header" style={{ flex: 1 }}>
            {title}
          </T>
          {action ? (
            <Press onPress={onAction} hitSlop={14}>
              <T v="label" color={colors.primary}>
                {action}
              </T>
            </Press>
          ) : null}
        </View>
      ) : null}
      {children}
    </Rise>
  );
}

/** Moves a colour towards white (above 0) or black (below 0). */
function shade(hex: string, by: number) {
  const to = by > 0 ? 255 : 0;
  return (
    "#" +
    [1, 3, 5]
      .map((at) => {
        const part = parseInt(hex.slice(at, at + 2), 16);
        return Math.round(part + (to - part) * Math.abs(by))
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}

/** A white icon on a solid, softly lit circle. The filled version of an icon reads better in white, so it is used where there is one. */
export const IconTile = React.memo(function IconTile({
  name,
  color = colors.primary,
  size = 32,
  square,
}: {
  name: IconName;
  color?: string;
  size?: number;
  square?: boolean;
}) {
  const solid = name.replace(/-outline$/, "") as IconName;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: square ? size * 0.3 : size / 2,
        backgroundColor: color,
        backgroundImage: `linear-gradient(145deg, ${shade(color, 0.3)} 0%, ${color} 55%, ${shade(color, -0.14)} 100%)`,
        boxShadow: `0 ${Math.round(size * 0.09)}px ${Math.round(size * 0.22)}px ${color}4D`,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon
        name={solid in Ionicons.glyphMap ? solid : name}
        size={Math.round(size * 0.5)}
        color={colors.white}
      />
    </View>
  );
});

type RowProps = {
  left?: React.ReactNode;
  icon?: IconName;
  tone?: string;
  title: string;
  detail?: string;
  right?: React.ReactNode;
  value?: string;
  valueColor?: string;
  valueDetail?: string;
  onPress?: () => void;
  last?: boolean;
  chevron?: boolean;
  danger?: boolean;
  selected?: boolean;
  lines?: number;
} & Pick<
  PressableProps,
  | "accessibilityRole"
  | "accessibilityLabel"
  | "accessibilityState"
  | "aria-checked"
>;
export function Row({
  left,
  icon,
  tone,
  title,
  detail,
  right,
  value,
  valueColor,
  valueDetail,
  onPress,
  last: _last,
  chevron,
  danger,
  selected,
  lines = 1,
  ...access
}: RowProps) {
  const surface = useSurface();
  const ink = danger ? colors.danger : (tone ?? colors.primary);
  const content = (
    <>
      {left ??
        (icon ? (
          <IconTile name={icon} color={ink} />
        ) : null)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T
          v="row"
          numberOfLines={lines}
          color={danger ? colors.danger : undefined}
        >
          {title}
        </T>
        {detail ? (
          <T
            v="meta"
            numberOfLines={lines > 1 ? Math.max(3, lines) : 1}
            style={{ marginTop: 1 }}
          >
            {detail}
          </T>
        ) : null}
      </View>
      {value ? (
        <View
          style={{
            alignItems: "flex-end",
            flexShrink: left || icon ? 0 : 1,
            maxWidth: "62%",
          }}
        >
          <T v="row" num color={valueColor} numberOfLines={1}>
            {value}
          </T>
          {valueDetail ? (
            <T v="meta" style={{ marginTop: 1 }}>
              {valueDetail}
            </T>
          ) : null}
        </View>
      ) : null}
      {right}
      {chevron ? (
        <Icon name="chevron-forward" size={13} color={colors.chevron} />
      ) : null}
    </>
  );
  const shape = [
    styles.row,
    { backgroundColor: selected ? colors.primaryTint : surface },
  ];
  if (!onPress) return <View style={shape}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      {...access}
      onPress={onPress}
      android_ripple={ripple}
      style={({ pressed }) => [
        shape,
        pressed &&
          Platform.OS !== "android" && { backgroundColor: colors.fill },
      ]}
    >
      {content}
    </Pressable>
  );
}

/** The whole row switches, not only the small control at its end. */
export const ToggleRow = ({
  value,
  onChange,
  title,
  label = title,
  ...rest
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  title: string;
  label?: string;
} & Pick<RowProps, "detail" | "icon" | "tone" | "left">) => (
  <Row
    {...rest}
    title={title}
    lines={2}
    accessibilityRole="switch"
    accessibilityLabel={label}
    accessibilityState={{ checked: value }}
    aria-checked={value}
    onPress={() => onChange(!value)}
    right={<Toggle value={value} />}
  />
);

export function Toggle({ value }: { value: boolean }) {
  const track = useAnimatedStyle(() => ({
    backgroundColor: withTiming(value ? colors.primary : "#C9D0DC", {
      duration: 180,
    }),
  }));
  const knob = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withTiming(value ? 14 : 0, {
          duration: 180,
          easing: Easing.out(Easing.cubic),
        }),
      },
    ],
  }));
  return (
    <Animated.View style={[styles.track, track]}>
      <Animated.View style={[styles.knob, knob]} />
    </Animated.View>
  );
}

export function Button({
  label,
  onPress,
  kind = "primary",
  icon,
  disabled,
  busy,
  small,
  style,
}: {
  label: string;
  onPress?: () => void;
  kind?: "primary" | "soft" | "plain" | "danger";
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const solid = kind === "primary" || kind === "danger";
  const ink = solid ? colors.white : colors.primary;
  return (
    <Press
      dim={0.85}
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      hitSlop={small ? 8 : 4}
      onPress={onPress}
      style={[
        styles.button,
        small && { height: 30, paddingHorizontal: 13 },
        {
          backgroundColor:
            kind === "primary"
              ? colors.primary
              : kind === "danger"
                ? colors.danger
                : kind === "soft"
                  ? colors.primaryTint
                  : "transparent",
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size={14} color={ink} />
      ) : icon ? (
        <Icon name={icon} size={14} color={ink} />
      ) : null}
      <T
        v="label"
        color={ink}
        numberOfLines={1}
        style={{ fontFamily: font.semibold }}
      >
        {label}
      </T>
    </Press>
  );
}

export const IconButton = ({
  name,
  label,
  onPress,
  color = colors.ink,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  color?: string;
}) => (
  <Press
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={6}
    style={styles.iconButton}
  >
    <Icon name={name} size={18} color={color} />
  </Press>
);

export type Tone = "neutral" | "blue" | "green" | "amber" | "red";
const tones: Record<Tone, [string, string]> = {
  neutral: [colors.fill, colors.muted],
  blue: [colors.primaryTint, colors.primaryDark],
  green: [colors.successTint, colors.success],
  amber: [colors.warningTint, colors.warning],
  red: [colors.dangerTint, colors.danger],
};
export const Pill = ({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: Tone;
}) => (
  <View style={[styles.pill, { backgroundColor: tones[tone][0] }]}>
    <T v="tag" color={tones[tone][1]}>
      {label}
    </T>
  </View>
);

export function Notice({
  message,
  tone = "red",
  icon,
}: {
  message?: string;
  tone?: Tone;
  icon?: IconName;
}) {
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: tones[tone][0] }]}
    >
      <Icon
        name={
          icon ??
          (tone === "green"
            ? "checkmark-circle"
            : tone === "red"
              ? "alert-circle"
              : "information-circle")
        }
        size={15}
        color={tones[tone][1]}
      />
      <T color={tones[tone][1]} style={{ flex: 1 }}>
        {message}
      </T>
    </View>
  );
}

export function Chip({
  label,
  on,
  onPress,
  count,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  count?: number;
}) {
  const surface = useSurface();
  return (
    <Press
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8 }}
      accessibilityState={{ selected: on }}
      style={[
        styles.chip,
        { backgroundColor: on ? colors.primaryTint : surface },
        on && { borderColor: "#BBD3FF" },
      ]}
    >
      {on ? (
        <Icon name="checkmark" size={12} color={colors.primaryDark} />
      ) : null}
      <T v="label" color={on ? colors.primaryDark : colors.body}>
        {label}
      </T>
      {count ? (
        <T v="tag" num color={on ? colors.primary : colors.faint}>
          {count}
        </T>
      ) : null}
    </Press>
  );
}
export const Chips = ({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) => (
  <View style={[{ flexDirection: "row", flexWrap: "wrap", gap: 6 }, style]}>
    {children}
  </View>
);

/** A small heading for a set of choices inside a form. */
export const Caption = ({ children }: { children: string }) => (
  <T v="label" style={{ marginBottom: 8 }}>
    {children}
  </T>
);

export function Segments<K extends string>({
  items,
  value,
  onChange,
  onDark,
}: {
  items: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  onDark?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    items.findIndex(({ key }) => key === value),
  );
  const step = width / items.length;
  const thumb = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withTiming(index * step, {
          duration: 200,
          easing: Easing.out(Easing.cubic),
        }),
      },
    ],
  }));
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.segments,
        onDark && { backgroundColor: "rgba(255,255,255,0.13)" },
      ]}
    >
      <View
        style={{ flex: 1, flexDirection: "row" }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.thumb, { width: step }, thumb]}
          />
        ) : null}
        {items.map(({ key, label }) => {
          const on = key === value;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              aria-selected={on}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => {
                if (!on) onChange(key);
              }}
              style={styles.segment}
            >
              <T
                v="label"
                numberOfLines={1}
                color={
                  on
                    ? colors.primaryDark
                    : onDark
                      ? "rgba(255,255,255,0.86)"
                      : colors.muted
                }
                style={on && { fontFamily: font.semibold }}
              >
                {label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Bar({
  share,
  color = colors.primary,
  height = 4,
  track = colors.fill,
}: {
  share: number;
  color?: string;
  height?: number;
  track?: string;
}) {
  return (
    <View
      style={{
        height,
        borderRadius: height,
        backgroundColor: track,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(1, share)) * 100}%`,
          height,
          borderRadius: height,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function Empty({
  icon,
  title,
  detail,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  detail: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <Cell
      style={{
        alignItems: "center",
        paddingVertical: 26,
        paddingHorizontal: 28,
        gap: 3,
      }}
    >
      <IconTile name={icon} size={40} />
      <T v="heading" center style={{ marginTop: 9 }}>
        {title}
      </T>
      <T center style={{ maxWidth: 250 }}>
        {detail}
      </T>
      {action ? (
        <Button
          small
          label={action}
          onPress={onAction}
          style={{ marginTop: 12 }}
        />
      ) : null}
    </Cell>
  );
}

/** Side by side figures, such as money in and money out. */
export const Figures = ({
  items,
}: {
  items: {
    label: string;
    value: string;
    color?: string;
    icon?: IconName;
    tone?: string;
    onPress?: () => void;
    access?: string;
  }[];
}) => {
  const surface = useSurface();
  return (
    <View style={[styles.card, { flexDirection: "row" }]}>
      {items.map(
        ({
          label,
          value,
          color,
          icon,
          tone = colors.primary,
          onPress,
          access,
        }) => (
          <Pressable
            key={label}
            disabled={!onPress}
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityLabel={access}
            onPress={onPress}
            android_ripple={ripple}
            style={[styles.figure, { backgroundColor: surface }]}
          >
            {icon ? (
              <IconTile name={icon} size={28} color={tone} />
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="meta" numberOfLines={1}>
                {label}
              </T>
              <T
                v="heading"
                num
                color={color}
                numberOfLines={1}
                fit={icon ? 13 : 17}
              >
                {value}
              </T>
            </View>
          </Pressable>
        ),
      )}
    </View>
  );
};

type Shell = {
  label?: string;
  optional?: boolean;
  hint?: string;
  error?: string;
};
/** Label on top, value under it, in one compact block. The line under it shows where you are typing. */
function FieldShell({
  label,
  optional,
  hint,
  error,
  focused,
  left,
  right,
  tall,
  children,
  onPress,
}: Shell & {
  onPress?: () => void;
  focused?: boolean;
  left?: React.ReactNode;
  right?: React.ReactNode;
  tall?: boolean;
  children: React.ReactNode;
}) {
  const surface = useSurface();
  const line = useAnimatedStyle(() => ({
    opacity: withTiming(focused || error ? 1 : 0, { duration: 140 }),
    transform: [
      { scaleX: withTiming(focused || error ? 1 : 0.6, { duration: 180 }) },
    ],
  }));
  const shape = [
    styles.field,
    { backgroundColor: surface },
    !label && { minHeight: 40 },
    tall && { alignItems: "flex-start" as const },
  ];
  const content = (
    <>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        {label ? (
          <T
            v="tag"
            color={
              error ? colors.danger : focused ? colors.primary : colors.muted
            }
          >
            {label}
            {optional ? (
              <T
                v="tag"
                color={colors.faint}
                style={{ fontFamily: font.regular }}
              >
                {" "}
                optional
              </T>
            ) : null}
          </T>
        ) : null}
        {children}
        {error ? (
          <T v="tag" color={colors.danger}>
            {error}
          </T>
        ) : hint ? (
          <T
            v="tag"
            color={colors.faint}
            style={{ marginTop: 1, fontFamily: font.regular }}
          >
            {hint}
          </T>
        ) : null}
      </View>
      {right}
      {label ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.focus,
            { backgroundColor: error ? colors.danger : colors.primary },
            line,
          ]}
        />
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable
      accessible={false}
      focusable={false}
      onPress={onPress}
      style={shape}
    >
      {content}
    </Pressable>
  ) : (
    <View style={shape}>{content}</View>
  );
}

/** Opens the keyboard through `typeIn`, so the page makes room first. Until then, taps go to `press` and not to the input. */
function useTyping(
  keyboardType: TextInputProps["keyboardType"],
  autoFocus?: boolean,
  secure?: boolean,
) {
  const input = useRef<Input>(null);
  const { typing } = useKeyboard();
  const early = roomFirst();
  const press = () =>
    typeIn(
      input.current,
      secure
        ? "password"
        : /pad|numeric/.test(keyboardType ?? "")
          ? "digits"
          : "text",
    );
  const start = useRef(press);
  start.current = press;
  useEffect(() => {
    if (!early || !autoFocus) return;
    const timer = setTimeout(() => start.current(), 380);
    return () => clearTimeout(timer);
  }, []);
  return {
    input,
    press: early ? press : undefined,
    reach: early && !typing ? ("none" as const) : ("auto" as const),
    autoFocus: early ? false : autoFocus,
  };
}

export function Field({
  label,
  optional,
  hint,
  error,
  icon,
  secure,
  style,
  prefix,
  ...input
}: TextInputProps &
  Shell & { icon?: IconName; secure?: boolean; prefix?: string }) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secure));
  const keys = useTyping(input.keyboardType, input.autoFocus, secure);
  return (
    <FieldShell
      onPress={keys.press}
      label={label}
      optional={optional}
      hint={hint}
      error={error}
      focused={focused}
      tall={input.multiline}
      left={
        icon ? (
          <Icon
            name={icon}
            size={15}
            color={focused ? colors.primary : colors.faint}
          />
        ) : undefined
      }
      right={
        secure ? (
          <Press
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            hitSlop={14}
            onPress={() => setHidden(!hidden)}
          >
            <Icon
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={16}
              color={colors.faint}
            />
          </Press>
        ) : undefined
      }
    >
      <View
        pointerEvents={keys.reach}
        style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
      >
        {prefix ? (
          <T v="label" color={colors.faint} style={{ fontSize: 12 }}>
            {prefix}
          </T>
        ) : null}
        <TextInput
          allowFontScaling={false}
          accessibilityLabel={label ?? input.placeholder}
          placeholderTextColor="#A4ADBC"
          selectionColor={colors.primary}
          {...input}
          ref={keys.input}
          autoFocus={keys.autoFocus}
          secureTextEntry={hidden}
          autoCapitalize={secure ? "none" : input.autoCapitalize}
          autoCorrect={secure ? false : input.autoCorrect}
          onFocus={(event) => {
            setFocused(true);
            input.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            input.onBlur?.(event);
          }}
          style={[
            styles.input,
            input.multiline && {
              textAlignVertical: "top",
              height: undefined,
              minHeight: 40,
              lineHeight: 17,
            },
            style,
          ]}
        />
      </View>
    </FieldShell>
  );
}

export const AmountField = ({
  value,
  onChange,
  ...rest
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  hint?: string;
  optional?: boolean;
  placeholder?: string;
}) => (
  <Field
    {...rest}
    prefix="KES"
    value={value}
    onChangeText={(next) => onChange(formatAmountInput(next))}
    keyboardType="decimal-pad"
    placeholder={rest.placeholder ?? "0"}
    style={tabular}
  />
);

/** The amount at the top of a money form. */
export function BigAmount({
  value,
  onChange,
  autoFocus,
  color = colors.ink,
  label = "Amount",
}: {
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  color?: string;
  label?: string;
}) {
  const size = value.length > 12 ? 20 : 26;
  const keys = useTyping("decimal-pad", autoFocus);
  const Wrap = keys.press ? Pressable : View;
  return (
    <Wrap
      {...(keys.press
        ? { accessible: false, focusable: false, onPress: keys.press }
        : null)}
      style={{ alignItems: "center", paddingVertical: 10 }}
    >
      <T v="meta">{label}</T>
      <View
        pointerEvents={keys.reach}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          marginTop: 2,
        }}
      >
        <T v="heading" color={colors.faint} style={{ marginRight: 6 }}>
          KES
        </T>
        <TextInput
          allowFontScaling={false}
          accessibilityLabel={label}
          ref={keys.input}
          autoFocus={keys.autoFocus}
          value={value}
          onChangeText={(next) => onChange(formatAmountInput(next))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.chevron}
          selectionColor={colors.primary}
          maxLength={18}
          style={[
            styles.metrics,
            tabular,
            styles.big,
            {
              color,
              fontSize: size,
              width: Math.max(44, (value.length || 1) * size * 0.62 + 12),
            },
          ]}
        />
      </View>
    </Wrap>
  );
}

/** Looks like a field and opens a picker. */
export function Picker({
  label,
  optional,
  value,
  placeholder = "Choose",
  left,
  onPress,
  icon = "chevron-down",
  hint,
}: {
  label?: string;
  optional?: boolean;
  value?: string;
  placeholder?: string;
  left?: React.ReactNode;
  onPress: () => void;
  icon?: IconName;
  hint?: string;
}) {
  return (
    <Press
      accessibilityLabel={(label ? label + ": " : "") + (value ?? placeholder)}
      onPress={onPress}
      dim={0.75}
    >
      <FieldShell
        label={label}
        optional={optional}
        hint={hint}
        left={left}
        right={<Icon name={icon} size={14} color={colors.faint} />}
      >
        <T
          v="row"
          numberOfLines={1}
          color={value ? colors.ink : "#A4ADBC"}
          style={{
            fontSize: 12,
            lineHeight: 20,
            fontFamily: value ? font.medium : font.regular,
          }}
        >
          {value ?? placeholder}
        </T>
      </FieldShell>
    </Press>
  );
}

const ripple = { color: "rgba(11,95,240,0.10)" };
const web =
  Platform.OS === "web"
    ? ({ outlineStyle: "none" } as unknown as TextStyle)
    : null;
const flat = Platform.OS === "android" ? { includeFontPadding: false } : null;
const styles = StyleSheet.create({
  metrics: { ...flat },
  card: { borderRadius: radius.lg, overflow: "hidden", gap: 2 },
  cell: { borderRadius: radius.cell, padding: 14 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: radius.cell,
    overflow: "hidden",
  },
  figure: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 12,
    borderRadius: radius.cell,
    overflow: "hidden",
  },
  button: {
    height: 40,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 18,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  notice: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 28,
    paddingHorizontal: 11,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segments: {
    flexDirection: "row",
    height: 32,
    padding: 3,
    borderRadius: 16,
    backgroundColor: "#E4E9F2",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  thumb: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 13,
    backgroundColor: colors.white,
    boxShadow: "0 1px 3px rgba(13,30,76,0.14)",
  },
  track: { width: 34, height: 20, borderRadius: 10, padding: 3 },
  knob: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.white,
    boxShadow: "0 1px 2px rgba(13,30,76,0.25)",
  },
  field: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.cell,
    overflow: "hidden",
  },
  focus: { position: "absolute", left: 0, right: 0, bottom: 0, height: 1.5 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 20,
    padding: 0,
    fontFamily: font.medium,
    fontSize: 12,
    color: colors.ink,
    ...web,
    ...flat,
  },
  big: {
    fontFamily: font.semibold,
    letterSpacing: -0.6,
    textAlign: "left",
    padding: 0,
    height: 36,
    ...web,
  },
});
