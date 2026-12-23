import Storage from "expo-sqlite/kv-store";
import { gcm } from "@noble/ciphers/aes.js";
import { bytesToHex, hexToBytes } from "@noble/ciphers/utils.js";
import * as SecureStore from "expo-secure-store";
import { fromBase64, open, randomKey, seal, toBase64 } from "./crypto";

export type Doc = "ledger" | "images";
const keys: Record<Doc, string> = { ledger: "financeflow.ledger.v1", images: "financeflow.images.v1" };
const encryptionKey = "financeflow.encryption.v1";
const sealedPrefix = "sealed:";
const legacyPrefix = "aes256gcm:";
let deviceKey: string | undefined;

/** The key lives in the phone's keystore and never leaves it, so a copied database cannot be read elsewhere. */
async function loadKey(create: boolean) {
  if (deviceKey) return deviceKey;
  const saved = await SecureStore.getItemAsync(encryptionKey);
  if (saved) return (deviceKey = toBase64(hexToBytes(saved)));
  if (!create) throw new Error("The device key is unavailable.");
  const key = randomKey(32);
  await SecureStore.setItemAsync(encryptionKey, bytesToHex(fromBase64(key)), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return (deviceKey = key);
}

export async function loadDoc(doc: Doc) {
  const stored = await Storage.getItem(keys[doc]);
  if (!stored) return null;
  if (stored.startsWith(sealedPrefix)) return open(await loadKey(false), stored.slice(sealedPrefix.length));
  if (!stored.startsWith(legacyPrefix)) return stored;
  const [nonce, content] = stored.slice(legacyPrefix.length).split(":");
  if (!nonce || !content) throw new Error("The saved data is incomplete.");
  return new TextDecoder().decode(gcm(fromBase64(await loadKey(false)), hexToBytes(nonce)).decrypt(hexToBytes(content)));
}

export const saveDoc = async (doc: Doc, value: string) => Storage.setItem(keys[doc], sealedPrefix + (await seal(await loadKey(true), value)));

export async function eraseDocs() {
  await Promise.all(Object.values(keys).map((key) => Storage.removeItem(key)));
  await SecureStore.deleteItemAsync(encryptionKey);
  deviceKey = undefined;
}
