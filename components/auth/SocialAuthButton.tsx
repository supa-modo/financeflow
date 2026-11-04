import React from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { Text } from "../Text";

type SocialProvider = "google" | "apple";

const LABELS: Record<SocialProvider, string> = {
  google: "Google",
  apple: "Apple",
};

type SocialAuthButtonProps = {
  provider: SocialProvider;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
};

function GoogleMark() {
  return (
    <Svg width={16} height={16} viewBox="0 0 48 48">
      <Path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"
      />
      <Path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"
      />
      <Path
        fill="#4CAF50"
        d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <Path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.1l6.3 5.3C37.4 38.4 44 33 44 24c0-1.3-.1-2.7-.4-3.5z"
      />
    </Svg>
  );
}

export function SocialAuthButton({
  provider,
  onPress,
  loading = false,
  disabled = false,
}: SocialAuthButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      className={`h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#E4E8F0] bg-white px-2 ${
        disabled || loading ? "opacity-70" : "active:opacity-80"
      }`}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#10182F" />
      ) : (
        <>
          {provider === "google" ? (
            <GoogleMark />
          ) : (
            <View>
              <Ionicons name="logo-apple" size={16} color="#111111" />
            </View>
          )}
          <Text
            className="text-[10px] font-semibold text-ink"
            numberOfLines={1}
          >
            {LABELS[provider]}
          </Text>
        </>
      )}
    </Pressable>
  );
}
