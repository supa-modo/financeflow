import { Keyboard, Platform, TextInput } from "react-native";

/** Reports how tall the keyboard is above the navigation bar, and 0 once it has gone. */
export function onKeyboard(change: (height: number) => void) {
  const ios = Platform.OS === "ios";
  const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (event) => change(event.endCoordinates.height));
  const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => change(0));
  return () => { show.remove(); hide.remove(); };
}

/** True where a page must make room before the keyboard opens. See `KeyboardSpace` for why. */
export const roomFirst = () => Platform.OS === "android";

export const focusedInput = () => TextInput.State.currentlyFocusedInput() as React.ComponentRef<typeof TextInput> | null;
