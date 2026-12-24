import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { randomUUID } from "expo-crypto";
import { writeBackup, imagesSchema, type BackupContent, type Images } from "./backup-format";
import { biometricsReady, confirmIdentity } from "./biometrics";
import { today } from "./calendar";
import { applyCommand, readLedger, type Command } from "./ledger";
import { emptyLedger, requireThat, type Ledger } from "./ledger-schema";
import { eraseCredential, loadCredential, makeCredential, needsStrengthening, passwordMatches, saveCredential, type Credential } from "./local-auth";
import { eraseDocs, loadDoc, saveDoc } from "./local-storage";
import { leftTheApp, resetAwayPass, mayStayOpen } from "./away";
import { syncReminders } from "./reminders";
import { importMessages } from "./sms/import";
import { readMessages, smsAccess, watchMessages, type SmsAccess } from "./sms/device";
import { toast } from "./toast";

export type Status = "loading" | "error" | "welcome" | "locked" | "open";
type Store = {
  status: Status; ledger: Ledger; images: Images; date: string; identifier: string;
  access: SmsAccess; reminderError: string;
  retry: () => void;
  createProfile: (name: string, identifier: string, password: string) => Promise<void>;
  unlock: (password: string) => Promise<void>;
  unlockWithFingerprint: () => Promise<boolean>;
  lock: () => void;
  checkPassword: (password: string) => Promise<boolean>;
  setPassword: (password: string) => Promise<void>;
  resetWithFingerprint: (password: string) => Promise<void>;
  dispatch: (command: Command) => Promise<string>;
  update: (change: (ledger: Ledger) => Ledger) => Promise<void>;
  setImage: (key: string, uri: string | null) => Promise<void>;
  sync: (quiet?: boolean) => Promise<number>;
  refreshAccess: () => Promise<SmsAccess>;
  makeBackup: (password: string) => Promise<string>;
  restore: (content: BackupContent, password?: string) => Promise<void>;
  eraseAll: () => Promise<void>;
};

const Context = createContext<Store | null>(null);
const DAY = 86_400_000;

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [ledger, setLedger] = useState(emptyLedger);
  const [images, setImages] = useState<Images>({});
  const [credential, setCredential] = useState<Credential | null>(null);
  const [date, setDate] = useState(today);
  const [access, setAccess] = useState<SmsAccess>("denied");
  const [foreground, setForeground] = useState(0);
  const [reminderError, setReminderError] = useState("");
  const latest = useRef(ledger);
  const latestImages = useRef(images);
  const statusNow = useRef(status);
  statusNow.current = status;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const reminders = useRef<Promise<unknown>>(Promise.resolve());
  const failures = useRef({ count: 0, until: 0 });

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const [saved, pictures, login] = await Promise.all([loadDoc("ledger"), loadDoc("images"), loadCredential()]);
      latest.current = saved ? readLedger(JSON.parse(saved)) : emptyLedger;
      latestImages.current = pictures ? imagesSchema.parse(JSON.parse(pictures)) : {};
      setLedger(latest.current);
      setImages(latestImages.current);
      setCredential(login);
      setStatus(login ? "locked" : "welcome");
    } catch {
      setStatus("error");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  /** Runs changes one after another. Each is saved before it shows, so the screen never promises what storage lost. */
  const enqueue = useCallback(<T,>(work: () => Promise<T>) => {
    const pending = queue.current.catch(() => {}).then(work);
    queue.current = pending;
    return pending;
  }, []);
  const update = useCallback((change: (ledger: Ledger) => Ledger) => enqueue(async () => {
    const next = change(latest.current);
    if (next === latest.current) return;
    await saveDoc("ledger", JSON.stringify(next));
    latest.current = next;
    setLedger(next);
  }), [enqueue]);

  const dispatch = useCallback(async (command: Command) => {
    const id = randomUUID();
    await update((previous) => applyCommand(previous, command, id));
    return id;
  }, [update]);

  const setImage = useCallback((key: string, uri: string | null) => enqueue(async () => {
    const next = { ...latestImages.current };
    if (uri) next[key] = uri; else delete next[key];
    imagesSchema.parse(next);
    await saveDoc("images", JSON.stringify(next));
    latestImages.current = next;
    setImages(next);
  }), [enqueue]);

  const refreshAccess = useCallback(async () => {
    const result = await smsAccess().catch((): SmsAccess => "unsupported");
    setAccess((current) => (current === "blocked" && result === "denied" ? current : result));
    return result;
  }, []);

  const sync = useCallback(async (quiet = false) => {
    if (statusNow.current !== "open" || !latest.current.profile.smsEnabled || (await refreshAccess()) !== "granted") return 0;
    let posted = 0;
    // Two extra days are read again, since networks can deliver messages late and out of order.
    const raws = await readMessages(latest.current.profile.smsSince - 2 * DAY);
    await update((previous) => {
      const result = importMessages(previous, raws, randomUUID);
      posted = result.posted;
      return result.ledger;
    });
    if (posted && !quiet) toast(posted === 1 ? "1 new transaction added from your messages" : posted + " new transactions added from your messages");
    return posted;
  }, [refreshAccess, update]);

  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") { if (state === "background") leftTheApp(); return; }
      setDate(today());
      if (statusNow.current === "open" && !mayStayOpen(latest.current.profile.lockAfter)) setStatus("locked");
      resetAwayPass();
      setForeground((count) => count + 1);
    });
    const timer = setInterval(() => setDate(today()), 30_000);
    return () => { listener.remove(); clearInterval(timer); };
  }, []);

  const smsEnabled = ledger.profile.smsEnabled;
  useEffect(() => { void refreshAccess(); }, [foreground, refreshAccess]);
  useEffect(() => {
    if (status !== "open" || !smsEnabled) return;
    const run = () => { sync().catch(() => toast("Your messages could not be read just now.")); };
    run();
    return watchMessages(run);
  }, [status, smsEnabled, foreground, sync]);

  useEffect(() => {
    if (status !== "open") return;
    let active = true;
    // Waits for a pause in editing: rebuilding the phone's schedule on every change would slow saving down.
    const timer = setTimeout(() => {
      reminders.current = reminders.current.catch(() => {}).then(async () => {
        try {
          const allowed = await syncReminders(latest.current, date);
          if (active) setReminderError(allowed ? "" : "Allow notifications for FinanceFlow in your phone settings to get reminders.");
        } catch {
          if (active) setReminderError("Reminders could not be scheduled. Check notification permissions.");
        }
      });
    }, 1500);
    return () => { active = false; clearTimeout(timer); };
  }, [ledger, date, status, foreground]);

  const store = useMemo<Store>(() => {
    async function checkPassword(password: string) {
      const wait = Math.ceil((failures.current.until - Date.now()) / 1000);
      requireThat(wait <= 0, `Too many attempts. Try again in ${wait} seconds.`);
      const matches = credential ? await passwordMatches(credential, password) : false;
      if (matches) {
        failures.current = { count: 0, until: 0 };
        if (needsStrengthening(credential!)) await setPassword(password);
      }
      else {
        const count = failures.current.count + 1;
        failures.current = { count, until: count % 5 === 0 ? Date.now() + 30_000 * (count / 5) : 0 };
      }
      return matches;
    }
    async function setPassword(password: string) {
      const next = await makeCredential(credential?.identifier ?? latest.current.profile.email ?? "me", password);
      await saveCredential(next);
      setCredential(next);
    }
    return {
      status, ledger, images, date, access, reminderError, identifier: credential?.identifier ?? "",
      retry: () => void load(), lock: () => setStatus("locked"), dispatch, update, setImage, sync, refreshAccess, checkPassword, setPassword,
      async createProfile(name, identifier, password) {
        requireThat(!credential, "A profile already exists on this phone.");
        const next = await makeCredential(identifier, password);
        const contact = identifier.includes("@") ? { email: identifier.trim() } : { phone: identifier.trim() };
        await dispatch({ type: "profile", updates: { name: name.trim(), ...contact } });
        await saveCredential(next);
        setCredential(next);
        setStatus("open");
      },
      async unlock(password) {
        requireThat(await checkPassword(password), "That password is not right. Try again.");
        setStatus("open");
      },
      async unlockWithFingerprint() {
        if (!latest.current.profile.biometric || !(await biometricsReady()) || !(await confirmIdentity("Unlock FinanceFlow"))) return false;
        setStatus("open");
        return true;
      },
      async resetWithFingerprint(password) {
        requireThat(latest.current.profile.biometric && (await confirmIdentity("Confirm it is you to set a new password")), "Your fingerprint was not confirmed.");
        await setPassword(password);
        setStatus("open");
      },
      async makeBackup(password) {
        await queue.current.catch(() => {});
        return writeBackup({ ledger: latest.current, images: latestImages.current, credential }, password);
      },
      async restore(content, password) {
        const login = credential ?? content.credential ?? (password ? await makeCredential(content.ledger.profile.email || content.ledger.profile.phone || content.ledger.profile.name, password) : null);
        requireThat(login, "Choose a password for this phone.");
        // Fingerprints belong to the phone, not to the backup.
        const biometric = Boolean(credential) && latest.current.profile.biometric;
        const next = { ...content.ledger, profile: { ...content.ledger.profile, biometric } };
        await enqueue(async () => {
          await saveDoc("images", JSON.stringify(content.images));
          await saveDoc("ledger", JSON.stringify(next));
          if (!credential) await saveCredential(login);
          latest.current = next;
          latestImages.current = content.images;
          setLedger(next);
          setImages(content.images);
          setCredential(login);
          setStatus("open");
        });
      },
      async eraseAll() {
        await enqueue(async () => {
          await eraseDocs();
          await eraseCredential();
          latest.current = emptyLedger;
          latestImages.current = {};
          await syncReminders(emptyLedger, today()).catch(() => {});
          setLedger(emptyLedger);
          setImages({});
          setCredential(null);
          setStatus("welcome");
        });
      },
    };
  }, [status, ledger, images, date, access, reminderError, credential, load, dispatch, update, setImage, sync, refreshAccess, enqueue]);

  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useAppStore() {
  const store = React.use(Context);
  if (!store) throw new Error("FinanceFlow store is unavailable.");
  return store;
}
