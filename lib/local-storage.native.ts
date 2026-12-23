import Storage from "expo-sqlite/kv-store";
import { gcm } from "@noble/ciphers/aes.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/ciphers/utils.js";
import { getRandomBytesAsync } from "expo-crypto";
import * as SecureStore from "expo-secure-store";


const ledgerKey = "financeflow.ledger.v1";
const encryptionKey = "financeflow.encryption.v1";
const encryptedPrefix = "aes256gcm:";
let deviceKey: Uint8Array | undefined;

async function loadKey(create: boolean) {
  if (deviceKey) return deviceKey;
  const saved = await SecureStore.getItemAsync(encryptionKey);
  if (saved) return deviceKey = hexToBytes(saved);
  if (!create) throw new Error("The device key is unavailable.");
  const key = await getRandomBytesAsync(32);
  await SecureStore.setItemAsync(encryptionKey, bytesToHex(key), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return deviceKey = key;
}

export async function loadLocalLedger() {
  const stored = await Storage.getItem(ledgerKey);
  if (!stored || !stored.startsWith(encryptedPrefix)) return stored;
  const [nonce, content] = stored.slice(encryptedPrefix.length).split(":");
  if (!nonce || !content) throw new Error("The saved ledger is incomplete.");
  const bytes = gcm(await loadKey(false), hexToBytes(nonce)).decrypt(hexToBytes(content));
  return new TextDecoder().decode(bytes);
}

export async function writeLocalLedger(value: string) {
  const nonce = await getRandomBytesAsync(12);
  const content = gcm(await loadKey(true), nonce).encrypt(utf8ToBytes(value));
  return Storage.setItem(ledgerKey, encryptedPrefix + bytesToHex(nonce) + ":" + bytesToHex(content));
}
