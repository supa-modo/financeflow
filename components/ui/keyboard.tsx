import React, { createContext, use, useEffect, useMemo, useRef, useState } from "react";
import { Platform, TextInput, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { focusedInput, onKeyboard, roomFirst } from "../../lib/keyboard";

export type Input = React.ComponentRef<typeof TextInput>;
export type Kind = "digits" | "text" | "password";
type KeyboardState = { typing: boolean; lift: number; height: number; settled: number; space: SharedValue<number> | null };
const Space = createContext<KeyboardState>({ typing: false, lift: 0, height: 0, settled: 0, space: null });
/** `lift` is how much of the app's own window the keyboard covers. `height` is the height of that window. */
export const useKeyboard = () => use(Space);

/** The field that will be typed in once there is room for it. */
let waiting: Input | null = null;
let ask: ((input: Input, kind: Kind) => void) | null = null;
/** The tallest each kind of keyboard has been, down to the bottom of the screen. Too much room closes up, but too little makes Android slide the window. */
const seen: Partial<Record<Kind, number>> = {};

/** Starts typing in a field, once the page has moved it clear of where the keyboard will be. */
export function typeIn(input: Input | null, kind: Kind) {
  if (!input) return;
  if (ask && roomFirst()) ask(input, kind); else input.focus();
}

/**
 * Measures the keyboard once for the whole app.
 *
 * When a covered field gets the keyboard, Android may slide the whole window up to show it. Expo Go always works that way.
 * Making room at the same time would count the keyboard twice and leave a blank band above it. So the room is made first,
 * and the field is focused after that. It is already in view, and Android leaves the window where it is.
 *
 * Older Android versions shrink the window instead. What the window already gave up is taken off the space.
 */
export function KeyboardSpace({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [keyboard, setKeyboard] = useState(0);
  const [expected, setExpected] = useState(0);
  const [height, setHeight] = useState(0);
  const [settled, setSettled] = useState(0);
  const tallest = useRef(0);
  const kind = useRef<Kind>("text");
  const open = useRef(0);
  const early = useRef(0);
  const bottom = useRef(0);
  bottom.current = Platform.OS === "android" ? insets.bottom : 0;
  const space = useSharedValue(0);

  useEffect(() => {
    ask = (input, next) => {
      kind.current = next;
      if (open.current) { input.focus(); return; }
      waiting = input;
      // The room is already there, for example after a quick second tap.
      if (early.current) { setSettled((count) => count + 1); return; }
      setExpected(Math.round(seen[next] ?? tallest.current * 0.5));
    };
    const stop = onKeyboard((next) => {
      open.current = next;
      if (next) {
        seen[kind.current] = Math.max(seen[kind.current] ?? 0, next + bottom.current);
        setExpected(0);
      } else if (!waiting) {
        setExpected(0);
        // A field left focused would reopen the keyboard without telling the page first.
        if (roomFirst()) focusedInput()?.blur();
      }
      setKeyboard(next);
    });
    return () => { ask = null; waiting = null; stop(); };
  }, []);

  early.current = expected;
  const reach = keyboard ? keyboard + bottom.current : expected;
  const lift = Math.max(0, Math.round(reach - Math.max(0, tallest.current - height)));
  useEffect(() => {
    const done = () => setSettled((count) => count + 1);
    space.value = withTiming(lift, { duration: reduced ? 0 : 170, easing: Easing.out(Easing.cubic) }, (finished) => { if (finished) runOnJS(done)(); });
  }, [lift, reduced, space]);
  // The pages have made room and scrolled by now, so the keyboard can open.
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => { const input = waiting; waiting = null; input?.focus(); }, 50);
    return () => clearTimeout(timer);
  }, [settled]);
  // No keyboard came, for example because a real one is connected.
  useEffect(() => {
    if (!expected) return;
    const timer = setTimeout(() => { waiting = null; setExpected(0); }, 1500);
    return () => clearTimeout(timer);
  }, [expected]);

  const value = useMemo(() => ({ typing: reach > 0, lift, height, settled, space }), [reach > 0, lift, height, settled, space]);
  return <Space value={value}><View style={{ flex: 1 }} onLayout={(event) => {
    const next = event.nativeEvent.layout.height;
    tallest.current = Platform.OS === "web" ? next : Math.max(tallest.current, next);
    setHeight(next);
  }}>{children}</View></Space>;
}

/** Takes up the room the keyboard covers. It goes last in a page or a sheet. */
export function KeyboardRoom({ off, style }: { off?: boolean; style?: StyleProp<ViewStyle> }) {
  const { space } = useKeyboard();
  const room = useAnimatedStyle(() => ({ height: off || !space ? 0 : space.value }));
  return <Animated.View testID="keyboard-room" pointerEvents="none" style={[style, room]} />;
}

/** Scrolls the field being typed in, or about to be, out from behind the keyboard. */
export function useReveal(scroller: React.RefObject<ScrollViewInstance | null>, offset: React.RefObject<number>, off = false) {
  const { typing, settled } = useKeyboard();
  useEffect(() => {
    if (!typing || off) return;
    const early = waiting;
    const input = early ?? focusedInput();
    const view = scroller.current?.getNativeScrollRef();
    if (!input || !view) return;
    input.measureInWindow((_x: number, top: number, _width: number, height: number) => view.measureInWindow((_left: number, start: number, _across: number, tall: number) => {
      const hidden = top + height + 24 - (start + tall);
      if (hidden > 0) scroller.current?.scrollTo({ y: offset.current + hidden, animated: !early });
    }));
  }, [settled, typing, off, scroller, offset]);
}
