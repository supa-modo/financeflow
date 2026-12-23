import React, { useState } from "react";
import { Linking, Platform, View } from "react-native";
import { useRouter } from "expo-router";
import { useAppStore } from "../lib/AppStore";
import { requestReminderPermission } from "../lib/reminders";
import { requireThat } from "../lib/ledger-schema";
import { Text } from "../components/Text";
import { Button, Card, Feedback, Heading, Input, Row, Screen, Select, Sheet, Toggle, useSave } from "../components/finance/workspace";

export default function Settings() {
  const router = useRouter();
  const { ledger, dispatch, signOut, reminderError } = useAppStore();
  const { profile } = ledger;
  const [sheet, setSheet] = useState<"name" | "labels" | "categories" | "sign-out" | null>(null);
  const [text, setText] = useState("");
  const save = useSave();
  const initials = profile.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
  return <Screen title="Settings">
    <View className="items-center gap-2 py-2">
      <View className="h-[78px] w-[78px] items-center justify-center rounded-full border-2 border-[#CFE1FF] bg-ice"><Text className="text-2xl font-bold text-primary">{initials || "FF"}</Text></View>
      <Text className="text-[23px] font-bold tracking-[-0.5px] text-ink">{profile.name}</Text>
      <Text className="text-sm text-muted">Local profile</Text>
      <Button label="Edit profile" secondary icon="create-outline" onPress={() => { setText(profile.name); setSheet("name"); }} />
    </View>
    <Heading>Preferences</Heading>
    <Card>
      <Row icon="cash-outline" title="Currency" value="KES" />
      <Row icon="globe-outline" title="Time zone" value="Africa/Nairobi" />
      <Row icon="eye-off-outline" title="Hide money amounts" detail="Mask amounts across dashboards and lists." last
        trailing={<Toggle label="Hide money amounts" value={profile.masked} onChange={(masked) => void save.run(() => dispatch({ type: "profile", updates: { masked } }))} />} />
    </Card>
    <Heading>Reminders</Heading>
    <Card>
      <Row icon="notifications-outline" title="Device reminders" detail={Platform.OS === "web" ? "Available on Android and iOS." : "Bills and reviews with discreet notification text."}
        trailing={Platform.OS === "web" ? undefined : <Toggle label="Device reminders" value={profile.reminders} onChange={(reminders) => void save.run(async () => {
          if (reminders) requireThat(await requestReminderPermission(), "Turn on notifications for FinanceFlow in device settings.");
          await dispatch({ type: "profile", updates: { reminders } });
        })} />} />
      {Platform.OS !== "web" ? <>
        <View className="px-4 py-3"><Select label="Balance check-in reminder" value={String(profile.freshnessDays)} options={[{ value: "0", label: "Off" }, ...[7, 14, 30].map((value) => ({ value: String(value), label: "After " + value + " days" }))]}
          onChange={(value) => void save.run(() => dispatch({ type: "profile", updates: { freshnessDays: Number(value) as 0 | 7 | 14 | 30 } }))} /></View>
        <Row icon="calendar-outline" title="Monthly review" detail="Reminder on the first of each month." last
          trailing={<Toggle label="Monthly review" value={profile.monthlyReview} onChange={(monthlyReview) => void save.run(() => dispatch({ type: "profile", updates: { monthlyReview } }))} />} />
      </> : null}
    </Card>
    {reminderError ? <Feedback message={reminderError} /> : null}
    {Platform.OS !== "web" && (reminderError || save.error.includes("notifications")) ? <Button secondary label="Open device settings" onPress={() => void save.run(() => Linking.openSettings())} /> : null}
    <Heading>Tracking and data</Heading>
    <Card>
      <Row icon="pricetags-outline" title="Account labels" detail={ledger.labels.length + " custom labels"} onPress={() => { setText(""); setSheet("labels"); }} />
      <Row icon="list-outline" title="Activity and bill categories" detail={ledger.categories.length + " custom categories"} onPress={() => { setText(""); setSheet("categories"); }} />
      <Row icon="cloud-download-outline" title="Backup & restore" detail="Export a local file or restore your data." last onPress={() => router.push("/backup")} />
    </Card>
    <Card><Row icon="log-out-outline" title="Sign out" danger last onPress={() => setSheet("sign-out")} /></Card>
    {!sheet ? <Feedback message={save.error} /> : null}
    <Sheet open={Boolean(sheet)} close={() => { if (!save.busy) setSheet(null); }} title={sheet === "name" ? "Edit profile" : sheet === "labels" ? "Account labels" : sheet === "categories" ? "Custom categories" : "Sign out"}>
      {sheet === "sign-out" ? <>
        <Text className="text-sm text-muted">Your FinanceFlow data stays on this device. Use your local profile password to sign in again.</Text>
        <Button label="Sign out" onPress={signOut} />
      </> : <>
        {sheet === "labels" || sheet === "categories" ? <Text className="text-sm text-muted">{ledger[sheet].length ? ledger[sheet].join(" · ") : "No custom entries yet."}</Text> : null}
        <Input label={sheet === "name" ? "Display name" : "New name"} value={text} onChange={setText} />
        <Feedback message={save.error} />
        <Button label={sheet === "name" ? "Save profile" : "Add"} disabled={save.busy} onPress={() => void save.run(async () => {
          requireThat(text.trim(), "Enter a name.");
          if (sheet === "name") { await dispatch({ type: "profile", updates: { name: text.trim() } }); setSheet(null); }
          else if (sheet === "labels" || sheet === "categories") { await dispatch({ type: "custom", list: sheet, name: text }); setText(""); }
        })} />
      </>}
    </Sheet>
  </Screen>;
}
