import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppStore } from "../../lib/AppStore";
import {
  addDays,
  addMonths,
  displayDate,
  monthStart,
  dateValue,
} from "../../lib/calendar";
import { colors, radius } from "../../lib/theme";
import { onToast, type Toast } from "../../lib/toast";
import {
  Button,
  Card,
  Field,
  Icon,
  IconButton,
  IconTile,
  OnWhite,
  Picker,
  Press,
  Row,
  T,
  type IconName,
} from "./kit";
import { KeyboardRoom, useKeyboard, useReveal } from "./keyboard";

// Sheets draw inside the app's own window. A separate Android window reacts to the keyboard in its own way, which used to leave a gap.
let layers: [string, React.ReactNode][] = [];
const watchers = new Set<() => void>();
const place = (id: string, node: React.ReactNode) => {
  const others = layers.filter(([key]) => key !== id);
  if (!node && others.length === layers.length) return;
  layers = !node
    ? others
    : others.length === layers.length
      ? [...layers, [id, node]]
      : layers.map((layer) => (layer[0] === id ? [id, node] : layer));
  watchers.forEach((tell) => tell());
};
const watch = (tell: () => void) => {
  watchers.add(tell);
  return () => {
    watchers.delete(tell);
  };
};
const useLayers = () =>
  useSyncExternalStore(
    watch,
    () => layers,
    () => layers,
  );
export const useSheetOpen = () => useLayers().length > 0;
export const SheetHost = () => (
  <>
    {useLayers().map(([id, node]) => (
      <View key={id} style={StyleSheet.absoluteFill}>
        {node}
      </View>
    ))}
  </>
);

type SheetProps = {
  open: boolean;
  title: string;
  detail?: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Gives the sheet a steady height and leaves scrolling to its content. */ tall?: boolean;
};
export function Sheet(props: SheetProps) {
  const id = useId();
  const { status } = useAppStore();
  const visible = props.open && status !== "locked";
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useLayoutEffect(() => {
    place(
      id,
      mounted ? (
        <Panel {...props} open={visible} onGone={() => setMounted(false)} />
      ) : null,
    );
  });
  useEffect(() => () => place(id, null), [id]);
  return null;
}

const ease = Easing.bezier(0.2, 0, 0, 1);
function Panel({
  open,
  title,
  detail,
  onClose,
  children,
  tall,
  onGone,
}: SheetProps & { onGone: () => void }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { typing, lift, height } = useKeyboard();
  const [size, setSize] = useState(0);
  const shown = useSharedValue(0);
  const drag = useSharedValue(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const close = useRef(onClose);
  close.current = onClose;
  useReveal(scroller, offset);
  useEffect(() => {
    if (open) {
      if (!size) return;
      drag.value = 0;
    } else Keyboard.dismiss();
    shown.value = withTiming(
      open ? 1 : 0,
      {
        duration: reduced ? 0 : open ? 300 : 190,
        easing: open ? ease : Easing.in(Easing.quad),
      },
      (finished) => {
        if (finished && !open) runOnJS(onGone)();
      },
    );
  }, [open, size > 0, reduced]);
  useEffect(() => {
    if (!open) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      close.current();
      return true;
    });
    return () => back.remove();
  }, [open]);
  const pan = Gesture.Pan()
    .activeOffsetY(6)
    .onUpdate((event) => {
      drag.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > 80 || event.velocityY > 800) runOnJS(onClose)();
      else drag.value = withTiming(0, { duration: 180, easing: ease });
    });
  const travel = size || 600;
  const scrim = useAnimatedStyle(() => ({
    opacity: shown.value * (1 - Math.min(1, drag.value / travel) * 0.6),
  }));
  const panel = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - shown.value) * travel + drag.value }],
  }));
  // The room for the keyboard is part of the sheet, so its white runs on behind the keyboard.
  const room = height - insets.top - 10;
  const max = typing ? room : Math.min(room, height * 0.84);
  return (
    <OnWhite value={true}>
      <View
        style={{ flex: 1, justifyContent: "flex-end" }}
        pointerEvents={open ? "auto" : "none"}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.backdrop },
            scrim,
          ]}
        >
          <Pressable
            accessibilityLabel="Close"
            style={{ flex: 1 }}
            onPress={onClose}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          role="dialog"
          aria-label={title}
          onLayout={(event) => setSize(event.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            {
              maxHeight: max,
              opacity: size ? 1 : 0,
              paddingBottom: typing ? 0 : insets.bottom + 14,
            },
            tall && { height: Math.min(max, height * 0.72 + lift) },
            panel,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.head} collapsable={false}>
              <View style={styles.grabber} />
              <T v="title" accessibilityRole="header">
                {title}
              </T>
              {detail ? <T style={{ marginTop: 3 }}>{detail}</T> : null}
            </View>
          </GestureDetector>
          {tall ? (
            <View style={{ flex: 1, gap: 10 }}>{children}</View>
          ) : (
            <ScrollView
              ref={scroller}
              style={{ flexGrow: 0, flexShrink: 1 }}
              contentContainerStyle={{ gap: 12 }}
              onScroll={(event) => {
                offset.current = event.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={16}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          )}
          {typing ? <View style={{ height: 12 }} /> : null}
          <KeyboardRoom />
        </Animated.View>
      </View>
    </OnWhite>
  );
}

export type Option<K> = {
  key: K;
  label: string;
  detail?: string;
  left?: React.ReactNode;
  icon?: IconName;
  tone?: string;
  danger?: boolean;
};

export function OptionSheet<K extends string>({
  open,
  title,
  options,
  value,
  onPick,
  onClose,
  search,
  footer,
}: {
  open: boolean;
  title: string;
  options: Option<K>[];
  value?: K | null;
  onPick: (key: K) => void;
  onClose: () => void;
  search?: boolean;
  footer?: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const found = query
    ? options.filter(({ label, detail }) =>
        (label + " " + (detail ?? ""))
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      )
    : options;
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);
  const list = (
    <Card>
      {found.map((option) => {
        const on = option.key === value;
        return (
          <Row
            key={option.key}
            left={option.left}
            icon={option.icon}
            tone={option.tone}
            title={option.label}
            detail={option.detail}
            lines={option.detail && !option.left ? 2 : 1}
            danger={option.danger}
            selected={on}
            accessibilityState={{ selected: on }}
            onPress={() => {
              onClose();
              onPick(option.key);
            }}
            right={
              on ? (
                <Icon
                  name="checkmark-circle"
                  size={17}
                  color={colors.primary}
                />
              ) : null
            }
          />
        );
      })}
    </Card>
  );
  return (
    <Sheet open={open} title={title} onClose={onClose} tall={search}>
      {search ? (
        <>
          <SearchField value={query} onChange={setQuery} />
          <ScrollView
            style={{ flex: 1, borderRadius: radius.lg }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {found.length ? (
              list
            ) : (
              <T center style={{ paddingVertical: 24 }}>
                Nothing matches “{query}”.
              </T>
            )}
          </ScrollView>
        </>
      ) : (
        list
      )}
      {footer}
    </Sheet>
  );
}

/** The rounded search box used on lists. */
export const SearchField = ({
  value,
  onChange,
  placeholder = "Search",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) => (
  <View style={{ borderRadius: 21, overflow: "hidden" }}>
    <Field
      icon="search"
      placeholder={placeholder}
      value={value}
      onChangeText={onChange}
      autoCorrect={false}
      returnKeyType="search"
    />
  </View>
);

/** A grid of round shortcuts, for a short menu of things to start. */
export function TileSheet<K extends string>({
  open,
  title,
  options,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  options: { key: K; label: string; icon: IconName; tone: string }[];
  onPick: (key: K) => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 6 }}>
        {options.map(({ key, label, icon, tone }) => (
          <Press
            key={key}
            onPress={() => {
              onClose();
              onPick(key);
            }}
            style={{
              width: "33.333%",
              alignItems: "center",
              gap: 7,
              paddingVertical: 11,
            }}
          >
            <IconTile name={icon} size={42} color={tone} />
            <T v="label" center>
              {label}
            </T>
          </Press>
        ))}
      </View>
    </Sheet>
  );
}

export function Confirm({
  open,
  title,
  message,
  action,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  action: string;
  danger?: boolean;
  onConfirm: () => Promise<unknown> | void;
  onClose: () => void;
}) {
  const save = useSave();
  return (
    <Sheet
      open={open}
      title={title}
      detail={message}
      onClose={() => {
        if (!save.busy) {
          save.clear();
          onClose();
        }
      }}
    >
      {save.error ? (
        <T v="label" color={colors.danger}>
          {save.error}
        </T>
      ) : null}
      <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
        <Button
          style={{ flex: 1 }}
          kind="soft"
          label="Cancel"
          disabled={save.busy}
          onPress={onClose}
        />
        <Button
          style={{ flex: 1 }}
          label={action}
          kind={danger ? "danger" : "primary"}
          busy={save.busy}
          onPress={() =>
            void save.run(async () => {
              await onConfirm();
              onClose();
            })
          }
        />
      </View>
    </Sheet>
  );
}

/** Runs one save at a time and keeps its error for the form to show. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
      return true;
    } catch (reason) {
      setError(messageOf(reason));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  const clear = useCallback(() => setError(""), []);
  return { busy, error, run, clear, setError };
}

function messageOf(reason: unknown) {
  if (
    reason &&
    typeof reason === "object" &&
    "issues" in reason &&
    Array.isArray(reason.issues)
  ) {
    const issue = reason.issues[0] as
      | { message?: string; path?: unknown[] }
      | undefined;
    if (issue?.message && !/^(Too|Invalid|Expected)/.test(issue.message))
      return issue.message;
    return (
      "Check the " + String(issue?.path?.[0] ?? "details") + " and try again."
    );
  }
  return reason instanceof Error
    ? reason.message
    : "Something went wrong. Try again.";
}

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];
export function DateField({
  label,
  value,
  onChange,
  max,
  min,
  optional,
  placeholder = "Choose a date",
}: {
  label: string;
  value: string | null;
  onChange: (day: string) => void;
  max?: string;
  min?: string;
  optional?: boolean;
  placeholder?: string;
}) {
  const { date } = useAppStore();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthStart(value ?? date));
  const lead = (dateValue(month).getUTCDay() + 6) % 7;
  const count = dateValue(addDays(addMonths(month, 1), -1)).getUTCDate();
  const cells = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: count }, (_, index) => addDays(month, index)),
  ];
  const pick = (day: string) => {
    onChange(day);
    setOpen(false);
  };
  const blocked = Boolean(max && addMonths(month, 1) > max);
  return (
    <>
      <Picker
        label={label}
        optional={optional}
        icon="calendar-outline"
        placeholder={placeholder}
        value={
          value
            ? (value === date
                ? "Today, "
                : value === addDays(date, -1)
                  ? "Yesterday, "
                  : "") + displayDate(value)
            : undefined
        }
        onPress={() => {
          Keyboard.dismiss();
          setMonth(monthStart(value ?? date));
          setOpen(true);
        }}
      />
      <Sheet open={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <T v="heading" style={{ flex: 1, paddingLeft: 4 }}>
            {displayDate(month, { month: "long", year: "numeric" })}
          </T>
          <IconButton
            label="Previous month"
            name="chevron-back"
            onPress={() => setMonth(addMonths(month, -1))}
          />
          <IconButton
            label="Next month"
            name="chevron-forward"
            color={blocked ? colors.chevron : colors.ink}
            onPress={() => {
              if (!blocked) setMonth(addMonths(month, 1));
            }}
          />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {WEEK.map((name, index) => (
            <View key={index} style={[styles.cell, { height: 24 }]}>
              <T v="tag" color={colors.faint}>
                {name}
              </T>
            </View>
          ))}
          {cells.map((day, index) => {
            if (!day) return <View key={index} style={styles.cell} />;
            const off = Boolean((max && day > max) || (min && day < min));
            const on = day === value;
            return (
              <View key={index} style={styles.cell}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={displayDate(day)}
                  accessibilityState={{ selected: on, disabled: off }}
                  disabled={off}
                  hitSlop={4}
                  onPress={() => pick(day)}
                  style={({ pressed }) => [
                    styles.day,
                    day === date &&
                      !on && { borderWidth: 1, borderColor: colors.primary },
                    on && { backgroundColor: colors.primary },
                    pressed && !on && { backgroundColor: colors.fill },
                  ]}
                >
                  <T
                    v="row"
                    num
                    color={
                      on
                        ? colors.white
                        : off
                          ? colors.chevron
                          : day === date
                            ? colors.primary
                            : colors.ink
                    }
                  >
                    {Number(day.slice(8))}
                  </T>
                </Pressable>
              </View>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<Toast | null>(null);
  const shown = useSharedValue(0);
  useEffect(() => onToast((next) => setCurrent(next)), []);
  useEffect(() => {
    if (!current) return;
    shown.value = withTiming(1, { duration: 200 });
    const timer = setTimeout(
      () => {
        shown.value = withTiming(0, { duration: 180 }, (finished) => {
          if (finished) runOnJS(setCurrent)(null);
        });
      },
      current.action ? 5000 : 2800,
    );
    return () => clearTimeout(timer);
  }, [current, shown]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * 16 }],
  }));
  if (!current) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        {
          position: "absolute",
          left: 16,
          right: 16,
          bottom: insets.bottom + 104,
          alignItems: "center",
        },
        style,
      ]}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={styles.toast}
      >
        <T v="label" color={colors.white} style={{ flexShrink: 1 }}>
          {current.message}
        </T>
        {current.action ? (
          <Press
            hitSlop={12}
            onPress={() => {
              current.action!.run();
              setCurrent(null);
            }}
          >
            <T v="label" bold color="#8FBBFF">
              {current.action.label}
            </T>
          </Press>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: 16,
  },
  head: { paddingTop: 9, paddingBottom: 12, paddingHorizontal: 2 },
  grabber: {
    alignSelf: "center",
    width: 32,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
    marginBottom: 12,
  },
  cell: {
    width: "14.2857%",
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  day: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  toast: {
    maxWidth: 480,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#1F2937",
    boxShadow: "0 6px 20px rgba(13,30,76,0.22)",
  },
});
