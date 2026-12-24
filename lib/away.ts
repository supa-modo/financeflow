// Decides whether coming back to the app needs a password.
let leftAt = 0;
let passUntil = 0;

/** Call before opening a file picker, the share sheet or a permission screen, which all put the app in the background. */
export const expectToLeave = () => { passUntil = Date.now() + 5 * 60_000; };
export const leftTheApp = () => { leftAt = Date.now(); };
export const mayStayOpen = (lockAfter: number) => !leftAt || Date.now() < passUntil || Date.now() - leftAt < lockAfter * 60_000;
export const resetAwayPass = () => { leftAt = 0; passUntil = 0; };
