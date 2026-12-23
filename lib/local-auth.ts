import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { Platform } from "react-native";
import { requireThat } from "./ledger-schema";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "./validation";

const credentialKey = "financeflow.credentials.v1";
type Credential = { identifier: string; salt: string; verifier: string };
const read = () => Platform.OS === "web" ? AsyncStorage.getItem(credentialKey) : SecureStore.getItemAsync(credentialKey);
const write = (value: string) => Platform.OS === "web" ? AsyncStorage.setItem(credentialKey, value)
  : SecureStore.setItemAsync(credentialKey, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
const normalize = (value: string) => value.includes("@") ? value.trim().toLowerCase() : value.replace(/[\s-]/g, "").replace(/^(?:\+?254|0)/, "254");
const derive = (password: string, salt: string) => pbkdf2Async(sha256, password, hexToBytes(salt), { c: 600_000, dkLen: 32, asyncTick: 8 });

export async function loadCredential() {
  const value = await read();
  return value ? JSON.parse(value) as Credential : null;
}

export async function createCredential(identifier: string, password: string) {
  requireThat(!await loadCredential(), "This device already has a local profile. Sign in with its existing credentials.");
  requireThat(password.length >= MIN_PASSWORD_LENGTH && password.length <= MAX_PASSWORD_LENGTH, "Use a password between 8 and 128 characters.");
  const salt = bytesToHex(await Crypto.getRandomBytesAsync(16));
  await write(JSON.stringify({ identifier: normalize(identifier), salt, verifier: bytesToHex(await derive(password, salt)) }));
}

export async function verifyCredential(identifier: string, password: string) {
  const credential = await loadCredential();
  requireThat(credential, "Create a local profile with Sign Up to get started.");
  requireThat(password.length <= MAX_PASSWORD_LENGTH, "The sign-in details do not match this device.");
  const actual = await derive(password, credential.salt);
  const expected = hexToBytes(credential.verifier);
  const difference = actual.reduce((result, byte, index) => result | (byte ^ expected[index]!), 0);
  requireThat(difference === 0 && credential.identifier === normalize(identifier), "The sign-in details do not match this device.");
}
