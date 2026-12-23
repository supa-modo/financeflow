import AsyncStorage from "@react-native-async-storage/async-storage";

/** Browser preview only. The phone build uses local-storage.native.ts, which encrypts everything. */
export type Doc = "ledger" | "images";
const keys: Record<Doc, string> = { ledger: "financeflow.ledger.v1", images: "financeflow.images.v1" };

export const loadDoc = (doc: Doc) => AsyncStorage.getItem(keys[doc]);
export const saveDoc = (doc: Doc, value: string) => AsyncStorage.setItem(keys[doc], value);
export const eraseDocs = () => AsyncStorage.multiRemove(Object.values(keys));
