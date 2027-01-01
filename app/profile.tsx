import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Avatar } from "../components/marks";
import { Button, Card, Field, Figures, Press, Row, Section, T } from "../components/ui/kit";
import { Page } from "../components/ui/screen";
import { withSkeleton } from "../components/ui/skeleton";
import { useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { displayDate } from "../lib/calendar";
import { requireThat } from "../lib/ledger-schema";
import { pickImage } from "../lib/pick-image";
import { colors } from "../lib/theme";
import { toast } from "../lib/toast";
import { isEmail, isKenyanPhone } from "../lib/validation";
import { firstDay } from "../lib/view";

function Profile() {
  const { ledger, images, date, dispatch, setImage } = useAppStore();
  const router = useRouter();
  const save = useSave();
  const picture = useSave();
  const { profile } = ledger;
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const changed = name.trim() !== profile.name || email.trim() !== profile.email || phone.trim() !== profile.phone;
  const choose = () => picture.run(async () => { const uri = await pickImage("photo"); if (uri) await setImage("avatar", uri); });
  const submit = () => save.run(async () => {
    requireThat(name.trim(), "Enter your name.");
    requireThat(!email.trim() || isEmail(email), "Enter a valid email, or leave it empty.");
    requireThat(!phone.trim() || isKenyanPhone(phone), "Enter a valid phone number, such as 0712 345 678.");
    await dispatch({ type: "profile", updates: { name: name.trim(), email: email.trim(), phone: phone.trim() } });
    toast("Profile saved");
    router.back();
  });
  const stats = [[ledger.accounts.filter(({ archived }) => !archived).length, "Accounts"], [ledger.entries.filter((entry) => !entry.voidedOn && !(entry.type === "snapshot" && entry.opening)).length, "Records"], [ledger.bills.length, "Bills"]] as const;
  return <Page title="Profile" error={save.error || picture.error} footer={changed ? <Button label="Save changes" busy={save.busy} onPress={() => void submit()} /> : undefined}>
    <View style={{ alignItems: "center", gap: 8, paddingTop: 6, paddingBottom: 14 }}>
      <Press accessibilityLabel="Your photo" onPress={() => void choose()}><Avatar size={72} /></Press>
      <View style={{ alignItems: "center" }}><T v="title">{profile.name}</T><T v="meta">{ledger.entries.length ? "Tracking since " + displayDate(firstDay(ledger, date)) : "Everything stays on this phone"}</T></View>
      <View style={{ flexDirection: "row", gap: 2 }}>
        <Button small kind="soft" icon="camera-outline" label={images.avatar ? "Change photo" : "Add a photo"} busy={picture.busy} onPress={() => void choose()} />
        {images.avatar ? <Button small kind="plain" label="Remove" onPress={() => void picture.run(() => setImage("avatar", null))} /> : null}
      </View>
    </View>
    <Section style={{ marginTop: 0 }}><Figures items={stats.map(([value, label]) => ({ label, value: String(value) }))} /></Section>
    <Section title="Your details"><Card>
      <Field label="Name" value={name} onChangeText={setName} maxLength={100} autoComplete="name" />
      <Field label="Email" optional value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" maxLength={200} />
      <Field label="Phone" optional value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={40} />
    </Card></Section>
    <Section style={{ marginTop: 12 }}><Card><Row icon="settings-outline" tone={colors.muted} title="Open settings" chevron onPress={() => router.push("/settings")} /></Card></Section>
  </Page>;
}

export default withSkeleton(Profile, "list");
