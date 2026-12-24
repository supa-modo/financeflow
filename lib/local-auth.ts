import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { z } from "zod";
import { derive, fastDerive, fromBase64, randomKey, toBase64 } from "./crypto";
import { requireThat } from "./ledger-schema";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "./validation";

const credentialKey = "financeflow.credentials.v1";
const FULL_ROUNDS = 600_000;
/** Expo Go has no native password code, so it uses fewer rounds. The installed app raises them at the first unlock. */
const ROUNDS = fastDerive ? FULL_ROUNDS : 10_000;
/** Salt and verifier are hex. The password itself is never stored. */
export const credentialSchema = z.object({ identifier: z.string().min(1).max(200), salt: z.string().regex(/^[0-9a-f]{32}$/), verifier: z.string().regex(/^[0-9a-f]{64}$/), rounds: z.number().int().min(10_000).max(5_000_000).optional() });
export type Credential = z.infer<typeof credentialSchema>;

const web = Platform.OS === "web";
const read = () => (web ? AsyncStorage.getItem(credentialKey) : SecureStore.getItemAsync(credentialKey));
const write = (value: string) => (web ? AsyncStorage.setItem(credentialKey, value)
  : SecureStore.setItemAsync(credentialKey, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }));

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
const bytes = (text: string) => Uint8Array.from(text.match(/../g) ?? [], (pair) => parseInt(pair, 16));
const verifierFor = async (password: string, salt: string, rounds: number) => hex(fromBase64(await derive(password, toBase64(bytes(salt)), rounds)));
export const needsStrengthening = ({ rounds = FULL_ROUNDS }: Credential) => rounds < ROUNDS;

export async function loadCredential(): Promise<Credential | null> {
  const value = await read();
  return value ? credentialSchema.parse(JSON.parse(value)) : null;
}
export const saveCredential = (credential: Credential) => write(JSON.stringify(credential));
export const eraseCredential = async () => { if (web) await AsyncStorage.removeItem(credentialKey); else await SecureStore.deleteItemAsync(credentialKey); };

export async function makeCredential(identifier: string, password: string): Promise<Credential> {
  requireThat(password.length >= MIN_PASSWORD_LENGTH && password.length <= MAX_PASSWORD_LENGTH, "Use a password between 8 and 128 characters.");
  const salt = hex(fromBase64(randomKey(16)));
  return { identifier: identifier.trim(), salt, verifier: await verifierFor(password, salt, ROUNDS), rounds: ROUNDS };
}

export async function passwordMatches(credential: Credential, password: string) {
  if (!password || password.length > MAX_PASSWORD_LENGTH) return false;
  const actual = await verifierFor(password, credential.salt, credential.rounds ?? FULL_ROUNDS);
  let difference = 0;
  for (let i = 0; i < credential.verifier.length; i += 1) difference |= actual.charCodeAt(i) ^ credential.verifier.charCodeAt(i);
  return difference === 0;
}
