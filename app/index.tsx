import React, { useState } from "react";
import {
  ActivityIndicator,

  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Text } from "../components/Text";
import { FinanceFlowLogo } from "../components/brand/FinanceFlowLogo";
import { AuthField } from "../components/auth/AuthField";
import { SocialAuthButton } from "../components/auth/SocialAuthButton";
import { TextLink } from "../components/auth/TextLink";
import { useAppStore } from "../lib/AppStore";
import {
  validateLogin,
  type LoginErrors,
} from "../lib/validation";
import { Button, Feedback, Input, Sheet, useSave } from "../components/finance/workspace";

const welcomeBackground = require("../assets/images/financeflow_welcome_background.jpg");
const bannerBackground = require("../assets/images/financeflow_banner_background.jpg");

const WELCOME_ASPECT = 1280 / 537;
const BANNER_ASPECT = 1280 / 388;
const WELCOME_HEIGHT = 158;
const BANNER_HEIGHT = 110;


const signInShadow = {
  shadowColor: "#0A66FF",
  shadowOpacity: 0.26,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 7 },
  elevation: 3,
} as const;

function LeftFade({
  id,
  from,
  midOffset,
  endOffset,
  midOpacity = 0.92,
}: {
  id: string;
  from: string;
  midOffset: string;
  endOffset: string;
  midOpacity?: number;
}) {
  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={from} stopOpacity="1" />
          <Stop offset={midOffset} stopColor={from} stopOpacity={midOpacity} />
          <Stop offset={endOffset} stopColor={from} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

function WelcomeEdgeFade() {
  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
    >
      <Defs>
        <LinearGradient id="welcomeVertical" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
          <Stop offset="0.16" stopColor="#FFFFFF" stopOpacity="0.82" />
          <Stop offset="0.36" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="0.82" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="1" />
        </LinearGradient>
      </Defs>
      <Rect
        x="0"
        y="0"
        width="100%"
        height="100%"
        fill="url(#welcomeVertical)"
      />
    </Svg>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn, signedIn } = useAppStore();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [register, setRegister] = useState(false);
  const [newIdentifier, setNewIdentifier] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [info, setInfo] = useState<{ title: string; detail: string } | null>(null);
  const login = useSave();
  const signup = useSave();
  const busy = login.busy;
  const privacy = () => setInfo({ title: "Your money, your privacy", detail: "FinanceFlow stores your records on this device. Use Backup & restore to export a private copy. The app records the balances and moves you enter manually." });
  const localSignIn = () => setInfo({ title: "Sign in on this device", detail: "Use the email or phone number and password you chose when creating your local FinanceFlow profile." });

  function handleSignIn() {
    const nextErrors = validateLogin(identifier, password);
    setErrors(nextErrors);
    if (nextErrors.identifier || nextErrors.password) return;
    void login.run(() => signIn(identifier, password, false));
  }

  function updateIdentifier(value: string) {
    setIdentifier(value);
    if (errors.identifier)
      setErrors((current) => ({ ...current, identifier: undefined }));
  }

  function updatePassword(value: string) {
    setPassword(value);
    if (errors.password)
      setErrors((current) => ({ ...current, password: undefined }));
  }

  if (signedIn) return <Redirect href="/home" />;

  return (
    <View
      className="mx-auto w-full max-w-[430px] flex-1 bg-white"
      style={{ paddingTop: insets.top }}
    >
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: insets.bottom + 20,
          }}
        >
          <View className="flex-1">
            <View className="px-5 pt-12">
              <FinanceFlowLogo />
            </View>

            <View
              className="relative overflow-hidden"
              style={{ height: WELCOME_HEIGHT }}
            >
              <Image
                source={welcomeBackground}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
                style={styles.welcomeImage}
              />
              <LeftFade
                id="welcomeFade"
                from="#FFFFFF"
                midOffset="0.4"
                endOffset="0.78"
              />
              <WelcomeEdgeFade />
              <View className="h-full justify-end px-5 pb-5">
                <View className="max-w-[250px]">
                  <Text className="text-2xl font-extrabold tracking-[-0.035em] text-primary">
                    Welcome back !
                  </Text>
                  <Text className="mt-2 text-[0.85rem] tracking-[-0.1px] leading-[18px] text-gray-600">
                    View & manage all your money and assets, plan with
                    confidence.
                  </Text>
                </View>
              </View>
            </View>

            <View className="min-h-5 flex-1" />
            <Text className="pl-7 pr-4 pb-3 text-[0.8rem] tracking-[-0.1px] leading-[18px] text-gray-700">
              Sign in to your account to continue
            </Text>

            <View className="px-6">
              <AuthField
                value={identifier}
                onChangeText={updateIdentifier}
                placeholder="Email or Phone"
                icon="mail"
                keyboardType="email-address"
                returnKeyType="next"
                error={errors.identifier}
              />
              <View className="h-3" />
              <AuthField
                value={password}
                onChangeText={updatePassword}
                placeholder="Password"
                icon="password"
                secureTextEntry={!passwordVisible}
                secureVisible={passwordVisible}
                onToggleSecure={() => setPasswordVisible((current) => !current)}
                returnKeyType="go"
                onSubmitEditing={handleSignIn}
                error={errors.password}
              />

              <Pressable
                className="mt-3 self-end active:opacity-70"
                hitSlop={6}
                onPress={() => setInfo({ title: "Local password", detail: "Your password is tied to this device. If you have a backup, you can restore it from a new FinanceFlow installation after creating a new local profile." })}
              >
                <Text className="pr-2 text-xs font-semibold text-primary">
                  Forgot password?
                </Text>
              </Pressable>
              <Feedback message={login.error} />

              <Pressable
                onPress={handleSignIn}
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: busy,
                  busy: busy,
                }}
                className="mt-4 h-11 flex-row items-center justify-center gap-1.5 rounded-xl bg-primary active:opacity-90"
                style={signInShadow}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text className="text-[12px] font-semibold text-white">
                      Sign in
                    </Text>
                    <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                  </>
                )}
              </Pressable>

              <View className="mt-4 flex-row items-start justify-center">
                <Text className="text-[0.85rem] leading-[20px] text-gray-600">
                  Don't have an account?{" "}
                </Text>
                <TextLink
                    label="Sign Up"
                    textClassName="text-[0.8rem] font-semibold leading-[20px]"
                    onPress={() => { setNewIdentifier(identifier); setRegister(true); }}
                    disabled={busy}
                    accessibilityLabel="Sign up"
                  />
              </View>

              <View className="mt-6 flex-row items-center gap-3">
                <View className="h-px flex-1 bg-line" />
                <Text className="text-[11px] text-[#98A2B3]">
                  Or continue with
                </Text>
                <View className="h-px flex-1 bg-line" />
              </View>

              <View className="mt-4 flex-row gap-2.5">
                <SocialAuthButton
                  provider="google"

                  disabled={busy}
                  onPress={localSignIn}
                />
                <SocialAuthButton
                  provider="apple"

                  disabled={busy}
                  onPress={localSignIn}
                />
              </View>
            </View>

            <View className="mt-4 px-5">
              <View
                className="relative overflow-hidden rounded-2xl border border-white"
                style={{ height: BANNER_HEIGHT }}
              >
                <Image
                  source={bannerBackground}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                  style={styles.bannerImage}
                />
                <LeftFade
                  id="bannerFade"
                  from="#F4F9FF"
                  midOffset="0.4"
                  endOffset="0.75"
                  midOpacity={0.85}
                />
                <View className="h-full w-[70%] justify-center px-3.5">
                  <Text className="text-[0.8rem] font-extrabold leading-[20px] tracking-[-0.2px] text-ink">
                    Your money, your privacy
                  </Text>
                  <Text
                    className="mt-0.5 text-[0.7rem] leading-[16px] tracking-[-0.1px] text-gray-700"
                    numberOfLines={3}
                  >
                    No bank passwords. Track M{"\u2011"}Pesa, banks, MMFs and
                    SACCOs your way.
                  </Text>
                  <Pressable
                    onPress={privacy}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: busy,
                      busy: false,
                    }}
                    className="mt-2 h-[28px] min-w-[130px] flex-row items-center justify-center gap-1 self-start rounded-full bg-ink px-4 active:opacity-90"
                  >
                    <Text className="text-[0.7rem] font-semibold text-white">
                          How it works
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={11}
                          color="#FFFFFF"
                        />
                  </Pressable>
                </View>
              </View>

              <View className="mt-5 flex-row flex-wrap items-start justify-center">
                <Text className="text-center text-[0.78rem] leading-[20px] text-gray-600">
                  By continuing, you agree to our{" "}
                </Text>
                <TextLink
                  label={"Terms\u00A0of\u00A0Service"}
                  onPress={() => setInfo({ title: "Using FinanceFlow", detail: "FinanceFlow is a personal recording tool. Verify balances and payments with your provider before relying on a record." })}
                  textClassName="text-[0.78rem] font-semibold leading-[20px]"
                  disabled={busy}
                />
                <Text className="text-[0.78rem] leading-[20px] text-gray-600">
                  {" and "}
                </Text>
                <TextLink
                  label={"Privacy\u00A0Policy"}
                  onPress={privacy}
                  textClassName="text-[0.78rem] font-semibold leading-[20px]"
                  disabled={busy}
                />
                <Text className="text-[0.78rem] leading-[20px] text-gray-600">
                  .
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <Sheet open={register} close={() => { if (!signup.busy) setRegister(false); }} title="Create a local profile"
        subtitle="Choose credentials you can use to unlock FinanceFlow on this device.">
        <Input label="Email or phone" value={newIdentifier} onChange={setNewIdentifier} icon="mail-outline" />
        <AuthField value={newPassword} onChangeText={setNewPassword} placeholder="Password (8 characters or more)" icon="password" secureTextEntry />
        <Feedback message={signup.error} />
        <Button label={signup.busy ? "Creating profile…" : "Create profile"} disabled={signup.busy} onPress={() => void signup.run(async () => {
          const errors = validateLogin(newIdentifier, newPassword);
          if (errors.identifier || errors.password) throw new Error(errors.identifier ?? errors.password);
          await signIn(newIdentifier, newPassword, true);
        })} />
      </Sheet>
      <Sheet open={Boolean(info)} close={() => setInfo(null)} title={info?.title ?? ""}>
        <Text className="text-sm leading-5 text-muted">{info?.detail}</Text>
        <Button label="Done" onPress={() => setInfo(null)} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  welcomeImage: {
    position: "absolute",
    right: 0,
    top: 0,
    height: WELCOME_HEIGHT,
    width: WELCOME_HEIGHT * WELCOME_ASPECT,
  },
  bannerImage: {
    position: "absolute",
    right: 0,
    top: 0,
    height: BANNER_HEIGHT,
    width: BANNER_HEIGHT * BANNER_ASPECT,
  },
});
