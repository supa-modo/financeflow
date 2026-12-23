import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { expectToLeave } from "./away";
import { MAX_BACKUP } from "./backup-format";
import { requireThat } from "./ledger-schema";

const tooLarge = "This file is too large to be a FinanceFlow backup.";

export async function saveExport(name: string, content: string, mimeType: string) {
  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return;
  }
  expectToLeave();
  requireThat(await Sharing.isAvailableAsync(), "File sharing is unavailable on this device.");
  clearExports();
  const folder = new Directory(Paths.cache, "exports");
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, name);
  file.create({ overwrite: true });
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: "Save or send this file" });
}

/** The receiving app may still be reading a shared file when the share sheet closes, so copies are removed later. */
export function clearExports() {
  if (Platform.OS === "web") return;
  try {
    const folder = new Directory(Paths.cache, "exports");
    if (folder.exists) folder.delete();
  } catch { /* Android clears the cache by itself. */ }
}

/** The text of the chosen file, or null when nothing was chosen. */
export async function pickBackup() {
  if (Platform.OS === "web") {
    const file = await new Promise<globalThis.File | null>((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,.financeflow,application/json,text/plain";
      input.style.display = "none";
      function finish(file: globalThis.File | null) {
        input.remove();
        resolve(file);
      }
      input.addEventListener("change", () => finish(input.files?.[0] ?? null), { once: true });
      input.addEventListener("cancel", () => finish(null), { once: true });
      document.body.append(input);
      input.click();
    });
    if (!file) return null;
    requireThat(file.size <= MAX_BACKUP, tooLarge);
    return file.text();
  }

  expectToLeave();
  const result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  requireThat(asset, "Select a FinanceFlow backup file.");
  const file = new File(asset.uri);
  try {
    requireThat((asset.size ?? file.size) <= MAX_BACKUP, tooLarge);
    return await file.text();
  } finally {
    if (file.uri.startsWith(Paths.cache.uri) && file.exists) {
      try { file.delete(); } catch { /* The operating system can clear the picker cache later. */ }
    }
  }
}
