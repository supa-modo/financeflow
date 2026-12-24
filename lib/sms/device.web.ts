import type { RawMessage } from "./parse";
import type { SmsAccess } from "./device";

export type { SmsAccess };
// Browsers have no messages. During development this stands in for the phone with invented ones, so the screens can be tried.
export const smsSupported = __DEV__;
let allowed = false;
const listeners = new Set<() => void>();
const extra: RawMessage[] = [];

export const smsAccess = async (): Promise<SmsAccess> => (!smsSupported ? "unsupported" : allowed ? "granted" : "denied");
export async function requestSmsAccess(): Promise<SmsAccess> { allowed = smsSupported; return smsAccess(); }
export async function readMessages(since: number): Promise<RawMessage[]> {
  if (!smsSupported) return [];
  const { sampleMessages } = await import("./samples");
  return [...sampleMessages(), ...extra].filter(({ at }) => at > since);
}
export function watchMessages(onChange: () => void) { listeners.add(onChange); return () => { listeners.delete(onChange); }; }

if (smsSupported) {
  (globalThis as { __receiveMessage?: (sender: string, body: string) => void }).__receiveMessage = (sender, body) => {
    extra.push({ sender, body, at: Date.now() });
    listeners.forEach((listener) => listener());
  };
}
