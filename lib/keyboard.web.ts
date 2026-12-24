/** A browser has no keyboard of its own to report, so the walkthroughs stand one in to check the layout around it. */
export function onKeyboard(change: (height: number) => void) {
  if (!__DEV__) return () => {};
  const page = globalThis as { __keyboard?: (height: number) => void };
  page.__keyboard = change;
  return () => { delete page.__keyboard; };
}
