import React, { createContext, use, useEffect, useMemo, useRef, useState } from "react";
import { Platform, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { onKeyboard } from "../../lib/keyboard";

const Space = createContext({ typing: false, lift: 0, height: 0 });
/** `lift` is how much of the app's own window the keyboard covers. `height` is the height of that window. */
export const useKeyboard = () => use(Space);

/**
 * Measures the keyboard once for the whole app. Some Android versions shrink the window for the keyboard and some lay
 * the keyboard over it. Whatever the window already gave up is taken off, so the space is never counted twice.
 */
export function KeyboardSpace({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(0);
  const [height, setHeight] = useState(0);
  const tallest = useRef(0);
  useEffect(() => onKeyboard(setKeyboard), []);
  const reach = keyboard ? keyboard + (Platform.OS === "android" ? insets.bottom : 0) : 0;
  const lift = Math.max(0, Math.round(reach - Math.max(0, tallest.current - height)));
  const value = useMemo(() => ({ typing: keyboard > 0, lift, height }), [keyboard, lift, height]);
  return <Space value={value}><View style={{ flex: 1 }} onLayout={(event) => { const next = event.nativeEvent.layout.height; tallest.current = Platform.OS === "web" ? next : Math.max(tallest.current, next); setHeight(next); }}>{children}</View></Space>;
}

/** Scrolls the field being typed in out from behind the keyboard. */
export function useReveal(scroller: React.RefObject<ScrollViewInstance | null>, offset: React.RefObject<number>) {
  const { typing, lift } = useKeyboard();
  useEffect(() => {
    if (!typing || Platform.OS === "web") return;
    const timer = setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const view = scroller.current?.getNativeScrollRef();
      if (!input || !view) return;
      input.measureInWindow((_x: number, top: number, _width: number, height: number) => view.measureInWindow((_left: number, start: number, _across: number, tall: number) => {
        const hidden = top + height + 28 - (start + tall);
        if (hidden > 0) scroller.current?.scrollTo({ y: offset.current + hidden, animated: true });
      }));
    }, 120);
    return () => clearTimeout(timer);
  }, [typing, lift, scroller, offset]);
}
