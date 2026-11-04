import React, { useEffect, useRef, useState } from "react";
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
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Text } from "../components/Text";
import { FinanceFlowLogo } from "../components/brand/FinanceFlowLogo";
import { AuthField } from "../components/auth/AuthField";
import { SocialAuthButton } from "../components/auth/SocialAuthButton";
import { TextLink } from "../components/auth/TextLink";
import { useAppStore } from "../lib/AppStore";
import {
  displayNameFrom,
  validateLogin,
  type LoginErrors,
} from "../lib/validation";

const welcomeBackground = require("../assets/images/financeflow_welcome_background.jpg");
const bannerBackground = require("../assets/images/financeflow_banner_background.jpg");

const WELCOME_ASPECT = 1280 / 537;
const BANNER_ASPECT = 1280 / 388;
const WELCOME_HEIGHT = 158;
const BANNER_HEIGHT = 110;

type BusyAction = "sign-in" | "create" | "google" | "apple" | "privacy";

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
  const router = useRouter();
  const { signIn } = useAppStore();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [busy, setBusy] = useState<BusyAction | null>(null);
  const busyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (busyTimer.current) clearTimeout(busyTimer.current);
    };
  }, []);

  function begin(action: BusyAction, onDone?: () => void) {
    if (busy) return;
    setBusy(action);
    if (busyTimer.current) clearTimeout(busyTimer.current);
    busyTimer.current = setTimeout(() => {
      setBusy(null);
      onDone?.();
    }, 1400);
  }

  function handleSignIn() {
    const nextErrors = validateLogin(identifier, password);
    setErrors(nextErrors);
    if (nextErrors.identifier || nextErrors.password) return;
    begin("sign-in", () => {
      signIn(displayNameFrom(identifier));
      router.replace("/home");
    });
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
              >
                <Text className="pr-2 text-xs font-semibold text-primary">
                  Forgot password?
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSignIn}
                disabled={busy != null}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: busy != null,
                  busy: busy === "sign-in",
                }}
                className="mt-4 h-11 flex-row items-center justify-center gap-1.5 rounded-xl bg-primary active:opacity-90"
                style={signInShadow}
              >
                {busy === "sign-in" ? (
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
                {busy === "create" ? (
                  <ActivityIndicator size="small" color="#0A66FF" />
                ) : (
                  <TextLink
                    label="Sign Up"
                    textClassName="text-[0.8rem] font-semibold leading-[20px]"
                    onPress={() => begin("create")}
                    disabled={busy != null}
                    accessibilityLabel="Sign up"
                  />
                )}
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
                  loading={busy === "google"}
                  disabled={busy != null && busy !== "google"}
                  onPress={() => begin("google")}
                />
                <SocialAuthButton
                  provider="apple"
                  loading={busy === "apple"}
                  disabled={busy != null && busy !== "apple"}
                  onPress={() => begin("apple")}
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
                    onPress={() => begin("privacy")}
                    disabled={busy != null}
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: busy != null,
                      busy: busy === "privacy",
                    }}
                    className="mt-2 h-[28px] min-w-[130px] flex-row items-center justify-center gap-1 self-start rounded-full bg-ink px-4 active:opacity-90"
                  >
                    {busy === "privacy" ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text className="text-[0.7rem] font-semibold text-white">
                          How it works
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={11}
                          color="#FFFFFF"
                        />
                      </>
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="mt-5 flex-row flex-wrap items-start justify-center">
                <Text className="text-center text-[0.78rem] leading-[20px] text-gray-600">
                  By continuing, you agree to our{" "}
                </Text>
                <TextLink
                  label={"Terms\u00A0of\u00A0Service"}
                  textClassName="text-[0.78rem] font-semibold leading-[20px]"
                  disabled={busy != null}
                />
                <Text className="text-[0.78rem] leading-[20px] text-gray-600">
                  {" and "}
                </Text>
                <TextLink
                  label={"Privacy\u00A0Policy"}
                  textClassName="text-[0.78rem] font-semibold leading-[20px]"
                  disabled={busy != null}
                />
                <Text className="text-[0.78rem] leading-[20px] text-gray-600">
                  .
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
