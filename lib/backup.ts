import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { readLedger } from "./ledger";
import { requireThat, type Ledger } from "./ledger-schema";

const maxBytes = 25 * 1024 * 1024;
const backupSizeMessage = "Select a FinanceFlow backup smaller than 25 MB.";

export async function saveExport(name: string, content: string, mimeType: string) {
  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: mimeType });
    if (mimeType === "application/json") requireThat(blob.size <= maxBytes, "This backup exceeds the 25 MB restore limit.");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return;
  }
  requireThat(await Sharing.isAvailableAsync(), "File sharing is unavailable on this device.");
  const file = new File(Paths.cache, name);
  try {
    file.create({ overwrite: true });
    file.write(content);
    if (mimeType === "application/json") requireThat(file.size <= maxBytes, "This backup exceeds the 25 MB restore limit.");
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: "Save FinanceFlow export" });
  } finally {
    if (file.exists) file.delete();
  }
}

export async function pickBackup() {
  if (Platform.OS === "web") {
    const file = await new Promise<globalThis.File | null>((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json,text/plain";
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
    requireThat(file.size <= maxBytes, backupSizeMessage);
    return readBackup(await file.text());
  }

  const result = await DocumentPicker.getDocumentAsync({ type: ["application/json", "text/plain", "application/octet-stream"], copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  requireThat(asset, "Select a FinanceFlow backup file.");
  const file = new File(asset.uri);
  try {
    requireThat((asset.size ?? file.size) <= maxBytes, backupSizeMessage);
    return readBackup(await file.text());
  } finally {
    if (file.uri.startsWith(Paths.cache.uri) && file.exists) {
      try { file.delete(); } catch { /* The operating system can clear the picker cache later. */ }
    }
  }
}

export function readBackup(text: string) {
  requireThat(text.length <= maxBytes, backupSizeMessage);
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("This file is not a readable FinanceFlow backup."); }
  requireThat(parsed && typeof parsed === "object" && "format" in parsed && parsed.format === "financeflow-backup" && "data" in parsed, "Select a FinanceFlow backup file.");
  return readLedger(parsed.data);
}

export function backupText(ledger: Ledger) {
  return JSON.stringify({ format: "financeflow-backup", exportedAt: new Date().toISOString(), data: ledger }, null, 2);
}
