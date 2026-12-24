// Portable version: Web Crypto, used in the browser preview and by the tests.
const subtle = () => {
  const api = globalThis.crypto?.subtle;
  if (!api) throw new Error("Encryption is not available here.");
  return api;
};
export const toBase64 = (bytes: Uint8Array) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};
export const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

/** Whether password checks can use full strength without a long wait. */
export const fastDerive = true;

export const randomKey = (bytes: number) => toBase64(globalThis.crypto.getRandomValues(new Uint8Array(bytes)));

export async function derive(password: string, salt: string, rounds: number) {
  const key = await subtle().importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return toBase64(new Uint8Array(await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromBase64(salt), iterations: rounds }, key, 256)));
}

const aes = (key: string, use: "encrypt" | "decrypt") => subtle().importKey("raw", fromBase64(key), "AES-GCM", false, [use]);

export async function seal(key: string, text: string) {
  const nonce = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: nonce }, await aes(key, "encrypt"), new TextEncoder().encode(text)));
  const joined = new Uint8Array(12 + data.length);
  joined.set(nonce);
  joined.set(data, 12);
  return toBase64(joined);
}

export async function open(key: string, sealed: string) {
  const bytes = fromBase64(sealed);
  const data = await subtle().decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, await aes(key, "decrypt"), bytes.subarray(12));
  return new TextDecoder().decode(data);
}
