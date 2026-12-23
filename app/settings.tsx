import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import { Avatar } from "../components/marks";
import { Button, Card, Field, Icon, IconTile, Notice, Press, Row, Section, T, Toggle, type IconName } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { OptionSheet, Sheet, useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { biometricsReady, confirmIdentity } from "../lib/biometrics";
import { displayDate } from "../lib/calendar";
import { exportCsv } from "../lib/export-csv";
import { requireThat, type Ledger } from "../lib/ledger-schema";
import { requestReminderPermission } from "../lib/reminders";
import { colors } from "../lib/theme";
import { toast } from "../lib/toast";
import { MIN_PASSWORD_LENGTH } from "../lib/validation";

type Prefs = Ledger["profile"];
const LOCK = [["0", "Right away"], ["1", "After 1 minute"], ["5", "After 5 minutes"], ["15", "After 15 minutes"]] as const;
const FRESH = [["0", "Never"], ["7", "Every week"], ["14", "Every two weeks"], ["30", "Every month"]] as const;

export default function Settings() {
  const { ledger, date, dispatch, checkPassword, setPassword, eraseAll, lock, access, reminderError } = useAppStore();
  const router = useRouter();
  const save = useSave();
  const { profile } = ledger;
  const [fingerprint, setFingerprint] = useState(false);
  const [sheet, setSheet] = useState<"lock" | "fresh" | "password" | "erase" | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  useEffect(() => { biometricsReady().then(setFingerprint, () => {}); }, []);
  const set = (updates: Partial<Prefs>) => dispatch({ type: "profile", updates });
  const run = (work: () => Promise<unknown>) => void save.run(work);
  const open = (name: typeof sheet) => { save.clear(); setCurrent(""); setNext(""); setAgain(""); setSheet(name); };
  const reminders = (updates: Partial<Prefs>, on: boolean) => run(async () => {
    if (on) requireThat(await requestReminderPermission(), "Allow notifications for FinanceFlow in your phone settings first.");
    await set({ ...updates, ...(on ? { reminders: true } : {}) });
  });
  const toggle = (icon: IconName, title: string, detail: string, value: boolean, onChange: (value: boolean) => void, last?: boolean) =>
    <Row icon={icon} title={title} detail={detail} lines={2} last={last} right={<Toggle label={title} value={value} onChange={onChange} />} />;

  return <Page title="Settings" error={sheet ? "" : save.error}>
    <Section index={0} style={{ marginTop: 6 }}><Press dim={0.8} accessibilityLabel="Open profile" onPress={() => router.push("/profile")}><Card padded style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <Avatar size={52} /><View style={{ flex: 1, minWidth: 0 }}><T v="heading" numberOfLines={1}>{profile.name}</T><T v="meta" numberOfLines={1}>{profile.email || profile.phone || "Add your details"}</T></View><Icon name="chevron-forward" size={16} color={colors.chevron} />
    </Card></Press></Section>

    <Section title="Money" index={1}><Card>
      <Row icon="chatbubble-ellipses-outline" title="Messages" detail={!profile.smsEnabled ? "Add M-Pesa and bank transactions by themselves" : access === "granted" ? "On" : "Needs permission"} chevron onPress={() => router.push("/messages")} />
      <Row icon="pricetags-outline" title="Categories and rules" detail="Your own categories, and what is filed for you" chevron last onPress={() => router.push("/categories")} />
    </Card></Section>

    <Section title="Security and privacy" index={2}><Card>
      {fingerprint ? toggle("finger-print-outline", "Unlock with fingerprint", "Your password still works", profile.biometric, (on) => run(async () => {
        if (on) requireThat(await confirmIdentity("Turn on fingerprint unlock"), "Your fingerprint was not confirmed.");
        await set({ biometric: on });
      })) : null}
      <Row icon="lock-closed-outline" title="Lock when I leave" detail={LOCK.find(([key]) => Number(key) === profile.lockAfter)?.[1]} chevron onPress={() => open("lock")} />
      <Row icon="key-outline" title="Change password" chevron onPress={() => open("password")} />
      {toggle("eye-off-outline", "Hide amounts", "Shows dots in place of your money", profile.masked, (masked) => run(() => set({ masked })))}
      <Row icon="log-out-outline" title="Lock now" last onPress={lock} />
    </Card></Section>

    <Section title="Reminders" index={3}><Card>
      {toggle("notifications-outline", "Bill reminders", "On the days you chose for each bill", profile.reminders, (on) => (on ? reminders({}, true) : run(() => set({ reminders: false }))))}
      <Row icon="refresh-outline" title="Remind me to check balances" detail={FRESH.find(([key]) => Number(key) === profile.freshnessDays)?.[1]} chevron onPress={() => open("fresh")} />
      {toggle("calendar-outline", "Monthly review", "On the first day of each month", profile.monthlyReview, (on) => reminders({ monthlyReview: on }, on), true)}
    </Card>{reminderError ? <View style={{ marginTop: 10 }}><Notice tone="amber" message={reminderError} /></View> : null}</Section>

    <Section title="Your data" index={4}><Card>
      <Row icon="cloud-download-outline" title="Back up" detail={profile.lastBackup ? "Last on " + displayDate(profile.lastBackup) : "No backup yet"} chevron onPress={() => router.push("/backup")} />
      <Row icon="cloud-upload-outline" title="Restore a backup" chevron onPress={() => router.push("/restore")} />
      <Row icon="grid-outline" title="Export to a spreadsheet" detail="All activity as a CSV file, not encrypted" onPress={() => run(() => exportCsv(ledger, date))} />
      <Row icon="trash-outline" title="Erase everything" detail="Removes your profile and data from this phone" danger last onPress={() => open("erase")} />
    </Card></Section>
    <T v="meta" center style={{ marginTop: 22, paddingHorizontal: 30 }}>FinanceFlow {Constants.expoConfig?.version}{"\n"}Your data is stored on this phone and is never sent to a server.</T>

    <OptionSheet open={sheet === "lock"} title="Lock when I leave" value={String(profile.lockAfter)} onClose={() => setSheet(null)} options={LOCK.map(([key, label]) => ({ key, label }))} onPick={(key) => run(() => set({ lockAfter: Number(key) as Prefs["lockAfter"] }))} />
    <OptionSheet open={sheet === "fresh"} title="Remind me to check balances" value={String(profile.freshnessDays)} onClose={() => setSheet(null)} options={FRESH.map(([key, label]) => ({ key, label }))} onPick={(key) => reminders({ freshnessDays: Number(key) as Prefs["freshnessDays"] }, key !== "0")} />
    <Sheet open={sheet === "password"} title="Change password" onClose={() => setSheet(null)}>
      <Field label="Current password" secure value={current} onChangeText={setCurrent} />
      <Field label="New password" secure value={next} onChangeText={setNext} hint={`At least ${MIN_PASSWORD_LENGTH} characters`} />
      <Field label="New password again" secure value={again} onChangeText={setAgain} />
      <Notice message={save.error} />
      <Button label="Change password" busy={save.busy} disabled={!current || !next} onPress={() => run(async () => {
        requireThat(next.length >= MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`);
        requireThat(next === again, "The new passwords do not match.");
        requireThat(await checkPassword(current), "Your current password is not right.");
        await setPassword(next);
        setSheet(null);
        toast("Password changed");
      })} />
    </Sheet>
    <Sheet open={sheet === "erase"} title="Erase everything?" onClose={() => setSheet(null)}>
      <T>This deletes your profile, accounts, activity, bills and pictures from this phone. It cannot be undone. Make a backup first if you may need them.</T>
      <Field label="Enter your password to confirm" secure value={current} onChangeText={setCurrent} />
      <Notice message={save.error} />
      <Button kind="danger" label="Erase everything" busy={save.busy} disabled={!current} onPress={() => run(async () => { requireThat(await checkPassword(current), "That password is not right."); setSheet(null); await eraseAll(); })} />
      <Button kind="plain" label="Back up first" onPress={() => { setSheet(null); router.push("/backup"); }} />
    </Sheet>
  </Page>;
}
