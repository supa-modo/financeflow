import { Platform } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";

export async function biometricsReady() {
  if (Platform.OS === "web") return false;
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
}

export async function confirmIdentity(promptMessage: string) {
  if (Platform.OS === "web") return false;
  const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: "Use password", disableDeviceFallback: true, biometricsSecurityLevel: "strong" });
  return result.success;
}
