import { TextInput } from "react-native";

type Page = { __keyboard?: (height: number) => void; __roomFirst?: boolean };
const page = globalThis as Page;

/** A browser has no keyboard of its own to report, so the walkthroughs stand one in to check the layout around it. */
export function onKeyboard(change: (height: number) => void) {
  if (!__DEV__) return () => {};
  page.__keyboard = change;
  return () => { delete page.__keyboard; };
}

/** The walkthroughs turn this on to check the order Android needs. */
export const roomFirst = () => __DEV__ && page.__roomFirst === true;

/** The web version of React Native has an older name for this. */
export const focusedInput = () => (TextInput.State as unknown as { currentlyFocusedField: () => React.ComponentRef<typeof TextInput> | null }).currentlyFocusedField();
