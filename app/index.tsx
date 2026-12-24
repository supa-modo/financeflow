import React, { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions } from "react-native";
import { Redirect } from "expo-router";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RestoreFlow } from "../components/restore-flow";
import { Button, Field, IconButton, Notice, Rise, T } from "../components/ui/kit";
import { useSave } from "../components/ui/sheet";
import { useAppStore } from "../lib/AppStore";
import { requireThat } from "../lib/ledger-schema";
import { colors } from "../lib/theme";
import { isEmail, isKenyanPhone, MIN_PASSWORD_LENGTH } from "../lib/validation";

/** Shown when this phone has no profile yet. */
export default function Welcome() {
  const { status, createProfile } = useAppStore();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const save = useSave();
  const [view, setView] = useState<"start" | "create" | "restore">("start");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  if (status === "open") return <Redirect href="/home" />;
  const submit = () => save.run(async () => {
    requireThat(name.trim(), "Enter your name.");
    requireThat(isEmail(contact) || isKenyanPhone(contact), "Enter a valid email or phone number, such as 0712 345 678.");
    requireThat(password.length >= MIN_PASSWORD_LENGTH, `Use a password with at least ${MIN_PASSWORD_LENGTH} characters.`);
    requireThat(password === again, "The two passwords do not match.");
    await createProfile(name, contact, password);
  });

  if (view === "start") { const height = Math.round(screen.height * 0.56); return <View style={{ flex: 1, backgroundColor: colors.white }}>
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, height, overflow: "hidden" }}>
      <Image source={require("../assets/images/financeflow_welcome_background.jpg")} accessibilityIgnoresInvertColors style={{ position: "absolute", right: 0, top: 0, height, width: Math.max(screen.width, height * (1280 / 537)) }} />
      <Svg style={{ position: "absolute", inset: 0 }} width="100%" height="100%">
        <Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.75} /><Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={0} /><Stop offset="0.72" stopColor="#FFFFFF" stopOpacity={0} /><Stop offset="1" stopColor="#FFFFFF" /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
    <View style={{ flex: 1, width: "100%", maxWidth: 480, alignSelf: "center", paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}>
      <Rise index={0}><Image source={require("../assets/images/logo.png")} resizeMode="contain" accessibilityLabel="FinanceFlow" style={{ width: 176, height: 44 }} /></Rise>
      <View style={{ flex: 1 }} />
      <Rise index={1}><T v="display">Know where every shilling is.</T></Rise>
      <Rise index={2}><T style={{ marginTop: 10, marginBottom: 26, fontSize: 15, lineHeight: 22 }} color={colors.body}>Your bank, M-Pesa, money market and cash in one place, with your bills planned ahead. Everything stays on this phone.</T></Rise>
      <Rise index={3} style={{ gap: 10 }}>
        <Button label="Create my profile" onPress={() => setView("create")} />
        <Button kind="soft" label="Restore from a backup" onPress={() => setView("restore")} />
      </Rise>
    </View>
  </View>; }
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === "web" ? undefined : "padding"}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ width: "100%", maxWidth: 480, alignSelf: "center", paddingTop: insets.top + 6, paddingBottom: insets.bottom + 28, paddingHorizontal: 20 }}>
      <View style={{ marginLeft: -10, marginBottom: 10 }}><IconButton name="arrow-back" label="Go back" onPress={() => { save.clear(); setView("start"); }} /></View>
      <T v="title">{view === "create" ? "Create your profile" : "Restore from a backup"}</T>
      {view === "restore" ? <View style={{ marginTop: 14 }}><RestoreFlow /></View> : <View style={{ gap: 16, marginTop: 6 }}>
        <T style={{ marginBottom: 4 }}>It lives only on this phone, so there is nothing to confirm by email.</T>
        <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" maxLength={100} />
        <Field label="Email or phone" value={contact} onChangeText={setContact} autoCapitalize="none" autoCorrect={false} maxLength={200} />
        <Field label="Password" secure value={password} onChangeText={setPassword} autoComplete="new-password" hint={`At least ${MIN_PASSWORD_LENGTH} characters. Nobody can recover it for you, so keep it safe.`} />
        <Field label="Password again" secure value={again} onChangeText={setAgain} onSubmitEditing={() => void submit()} />
        <Notice message={save.error} />
        <Button label="Create profile" busy={save.busy} onPress={() => void submit()} />
      </View>}
    </ScrollView>
  </KeyboardAvoidingView>;
}
