import { Keyboard, Platform } from "react-native";

/** Reports how tall the keyboard is above the navigation bar, and 0 once it has gone. */
export function onKeyboard(change: (height: number) => void) {
  const ios = Platform.OS === "ios";
  const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (event) => change(event.endCoordinates.height));
  const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => change(0));
  return () => { show.remove(); hide.remove(); };
}
