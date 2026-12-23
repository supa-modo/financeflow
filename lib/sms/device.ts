import { PermissionsAndroid, Platform } from "react-native";
import device from "../../modules/financeflow-device";
import type { RawMessage } from "./parse";
import { SENDER_KEYS } from "./sources";

export type SmsAccess = "granted" | "denied" | "blocked" | "unsupported";
const permission = PermissionsAndroid.PERMISSIONS.READ_SMS!;

/** Needs the installed Android build. Expo Go and iPhones cannot read messages. */
export const smsSupported = Platform.OS === "android" && device !== null;

export async function smsAccess(): Promise<SmsAccess> {
  if (!smsSupported) return "unsupported";
  return (await PermissionsAndroid.check(permission)) ? "granted" : "denied";
}

export async function requestSmsAccess(): Promise<SmsAccess> {
  if (!smsSupported) return "unsupported";
  const result = await PermissionsAndroid.request(permission);
  return result === "granted" ? "granted" : result === "never_ask_again" ? "blocked" : "denied";
}

export async function readMessages(since: number): Promise<RawMessage[]> {
  return device ? device.readMessages(Math.max(0, since), SENDER_KEYS) : [];
}

/** Calls back when the inbox changes while the app is open. */
export function watchMessages(onChange: () => void) {
  if (!device) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const subscription = device.addListener("onInboxChange", () => {
    clearTimeout(timer);
    timer = setTimeout(onChange, 600);
  });
  return () => { clearTimeout(timer); subscription.remove(); };
}
