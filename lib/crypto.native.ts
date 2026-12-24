import { gcm } from "@noble/ciphers/aes.js";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { getRandomBytes } from "expo-crypto";
import device from "../modules/financeflow-device";

// Android does this natively in well under a second. The JavaScript fallback gives the same bytes in Expo Go and on iOS, slowly.
export const toBase64 = (bytes: Uint8Array) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x2000) text += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
  return btoa(text);
};
export const fromBase64 = (text: string) => {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
};
/** False in Expo Go, where a full-strength password check would take a minute or more. */
export const fastDerive = device !== null;

export const randomKey = (bytes: number) => toBase64(getRandomBytes(bytes));

export async function derive(password: string, salt: string, rounds: number) {
  if (device) return device.derive(password, salt, rounds);
  return toBase64(await pbkdf2Async(sha256, password, fromBase64(salt), { c: rounds, dkLen: 32, asyncTick: 8 }));
}

export async function seal(key: string, text: string) {
  if (device) return device.seal(key, text);
  const nonce = getRandomBytes(12);
  const data = gcm(fromBase64(key), nonce).encrypt(new TextEncoder().encode(text));
  const joined = new Uint8Array(12 + data.length);
  joined.set(nonce);
  joined.set(data, 12);
  return toBase64(joined);
}

export async function open(key: string, sealed: string) {
  if (device) return device.open(key, sealed);
  const bytes = fromBase64(sealed);
  return new TextDecoder().decode(gcm(fromBase64(key), bytes.subarray(0, 12)).decrypt(bytes.subarray(12)));
}
