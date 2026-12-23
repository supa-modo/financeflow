import React, { createContext, useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { loadLocalLedger, writeLocalLedger } from "./local-storage";
import { randomUUID } from "expo-crypto";
import { applyCommand, project, readLedger, type Command } from "./ledger";
import { emptyLedger, type Ledger } from "./ledger-schema";
import { createCredential, verifyCredential } from "./local-auth";
import { displayNameFrom } from "./validation";
import { today, daysBetween } from "./calendar";
import { syncReminders } from "./reminders";
import type { Account } from "./finance";

type AppStore = {
  ledger: Ledger; accounts: Account[]; userName: string; signedIn: boolean; storageError: string; ready: boolean; date: string;
  retry: () => void; dispatch: (command: Command) => Promise<string>;
  signIn: (identifier: string, password: string, create: boolean) => Promise<void>;
  signOut: () => void; restore: (ledger: Ledger) => Promise<void>;
  recover: (ledger: Ledger, identifier: string, password: string) => Promise<void>;
  recoveryComplete: boolean; clearRecovery: () => void; reminderError: string;
};

const AppStoreContext = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [ledger, setLedger] = useState(emptyLedger);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [recoveryComplete, setRecoveryComplete] = useState(false);
  const [date, setDate] = useState(today);
  const [foreground, setForeground] = useState(0);
  const [reminderError, setReminderError] = useState("");
  const latest = useRef(ledger);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const signingIn = useRef(false);
  const notificationQueue = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback(async () => {
    setStorageError("");
    try {
      const raw = await loadLocalLedger();
      const restored = raw ? readLedger(JSON.parse(raw)) : emptyLedger;
      latest.current = restored;
      setLedger(restored);
      setReady(true);
    } catch {
      setStorageError("FinanceFlow could not open the data saved on this device. Try loading it again.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const refresh = () => setDate(today());
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      refresh();
      setForeground((count) => count + 1);
    });
    const timer = setInterval(refresh, 60_000);
    return () => { listener.remove(); clearInterval(timer); };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    notificationQueue.current = notificationQueue.current.catch(() => {}).then(async () => {
      if (!active) return;
      try {
        const available = await syncReminders(ledger, date);
        if (active) setReminderError(available ? "" : "Allow FinanceFlow notifications in device settings to receive reminders.");
      } catch {
        if (active) setReminderError("Device reminders could not be updated. Check your notification permissions.");
      }
    });
    return () => { active = false; };
  }, [ledger, date, ready, foreground]);

  const commit = useCallback((update: (previous: Ledger) => Ledger) => {
    const pending = queue.current.catch(() => {}).then(async () => {
      const next = readLedger(update(latest.current));
      await writeLocalLedger(JSON.stringify(next));
      latest.current = next;
      setLedger(next);
    });
    queue.current = pending;
    return pending;
  }, []);

  async function dispatch(command: Command) {
    const id = randomUUID();
    await commit((previous) => applyCommand(previous, command, id));
    return id;
  }

  async function signIn(identifier: string, password: string, create: boolean) {
    if (signingIn.current) throw new Error("Another sign-in is in progress.");
    signingIn.current = true;
    try {
      if (create) await createCredential(identifier, password);
      else await verifyCredential(identifier, password);
      if (create && latest.current.profile.name === "there") {
        await dispatch({ type: "profile", updates: { name: displayNameFrom(identifier) } });
      }
      setSignedIn(true);
    } finally {
      signingIn.current = false;
    }
  }

  async function recover(data: Ledger, identifier: string, password: string) {
    if (ready || !storageError) throw new Error("Open Backup & restore from Settings.");
    await verifyCredential(identifier, password);
    await commit(() => data);
    setStorageError("");
    setSignedIn(true);
    setReady(true);
    setRecoveryComplete(true);
  }

  const accounts = React.useMemo(() => {
    const projection = project(ledger, date);
    return ledger.accounts.filter((account) => !account.archived).map((account) => {
      const last = projection.last.get(account.id);
      const balance = (projection.balances.get(account.id) ?? 0) / 100;
      return { ...account, balance, previousBalance: (last?.balance ?? 0) / 100, lastVerifiedDaysAgo: last ? daysBetween(last.date, date) : 0 };
    });
  }, [ledger, date]);

  return <AppStoreContext.Provider value={{
    ledger, accounts, userName: ledger.profile.name, signedIn, storageError, ready, date,
    retry: () => void load(), dispatch, signIn, signOut: () => setSignedIn(false),
    restore: (data) => commit(() => data), recover, recoveryComplete, clearRecovery: () => setRecoveryComplete(false), reminderError,
  }}>{children}</AppStoreContext.Provider>;
}

export function useAppStore() {
  const store = React.use(AppStoreContext);
  if (!store) throw new Error("FinanceFlow store is unavailable.");
  return store;
}
