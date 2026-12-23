import AsyncStorage from "@react-native-async-storage/async-storage";

const ledgerKey = "financeflow.ledger.v1";

export const loadLocalLedger = () => AsyncStorage.getItem(ledgerKey);
export const writeLocalLedger = (value: string) => AsyncStorage.setItem(ledgerKey, value);
