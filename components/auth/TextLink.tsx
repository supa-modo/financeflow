import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "../Text";

type TextLinkProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  textClassName?: string;
  color?: string;
  underlineOffset?: number;
  accessibilityLabel?: string;
};

export function TextLink({
  label,
  onPress,
  disabled = false,
  textClassName = "text-[0.8rem] font-semibold",
  color = "#0A66FF",
  underlineOffset = -2,
  accessibilityLabel,
}: TextLinkProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      className="active:opacity-70"
    >
      <View className="self-start">
        <Text className={textClassName} style={{ color }}>
          {label}
        </Text>
        <View
          style={{ height: 1, marginTop: underlineOffset, backgroundColor: color, borderRadius: 1 }}
        />
      </View>
    </Pressable>
  );
}
