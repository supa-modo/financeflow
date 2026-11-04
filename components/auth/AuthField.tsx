import React, { useState } from "react";
import { Pressable, View, type TextInputProps } from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Text } from "../Text";
import { TextInput } from "../TextInput";

type AuthFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon: "mail" | "password";
  error?: string;
  secureTextEntry?: boolean;
  onToggleSecure?: () => void;
  secureVisible?: boolean;
  keyboardType?: TextInputProps["keyboardType"];
  autoCapitalize?: TextInputProps["autoCapitalize"];
  autoCorrect?: boolean;
  returnKeyType?: TextInputProps["returnKeyType"];
  onSubmitEditing?: () => void;
};

export function AuthField({
  value,
  onChangeText,
  placeholder,
  icon,
  error,
  secureTextEntry = false,
  onToggleSecure,
  secureVisible = false,
  keyboardType = "default",
  autoCapitalize = "none",
  autoCorrect = false,
  returnKeyType,
  onSubmitEditing,
}: AuthFieldProps) {
  const [focused, setFocused] = useState(false);
  const iconColor = error ? "#F04438" : focused ? "#0A66FF" : "#98A2B3";
  const borderClass = error
    ? "border-[#F04438] bg-[#FFF8F7]"
    : focused
      ? "border-primary bg-[#F3F8FF]"
      : "border-gray-500";

  return (
    <View>
      <View
        className={`h-12 flex-row items-center rounded-full border px-3.5 ${borderClass}`}
      >
        {icon === "mail" ? (
          <Ionicons name="mail" size={18} color={iconColor} className="pl-3" />
        ) : (
          <MaterialIcons
            name="password"
            size={18}
            color={iconColor}
            className="pl-3"
          />
        )}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#98A2B3"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          selectionColor="#0A66FF"
          accessibilityLabel={placeholder}
          accessibilityHint={error}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="ml-2.5 h-full flex-1 text-sm text-gray-700"
        />
        {onToggleSecure ? (
          <Pressable
            onPress={onToggleSecure}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              secureVisible ? "Hide password" : "Show password"
            }
          >
            <Ionicons
              name={secureVisible ? "eye-outline" : "eye-off-outline"}
              size={18}
              color="#98A2B3"
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View className="mt-1.5 flex-row items-center gap-1 pl-4">
          <Ionicons name="alert-circle" size={12} color="#F04438" />
          <Text className="flex-1 text-[11px] text-[#D92D20]">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}
