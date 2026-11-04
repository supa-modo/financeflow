import React, { useState } from "react";
import { Pressable, View, type TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../Text";
import { TextInput } from "../TextInput";

type FieldShellProps = {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
};

export function FieldShell({ label, hint, error, children }: FieldShellProps) {
  return (
    <View>
      <Text className="text-[13px] font-semibold text-ink">{label}</Text>
      {hint ? <Text className="mt-0.5 text-[11px] leading-[15px] text-muted">{hint}</Text> : null}
      <View className="mt-2">{children}</View>
      {error ? (
        <View className="mt-1.5 flex-row items-center gap-1">
          <Ionicons name="alert-circle" size={12} color="#F04438" />
          <Text className="flex-1 text-[11px] text-[#D92D20]">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

function boxClass(focused: boolean, error?: string): string {
  if (error) return "border-[#F04438] bg-[#FFF8F7]";
  if (focused) return "border-primary bg-[#F7FAFF]";
  return "border-[#E4E8F0] bg-[#F9FAFC]";
}

type FormInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  prefix?: string;
  keyboardType?: TextInputProps["keyboardType"];
  autoCapitalize?: TextInputProps["autoCapitalize"];
  maxLength?: number;
  multiline?: boolean;
};

export function FormInput({
  value,
  onChangeText,
  placeholder,
  icon,
  error,
  prefix,
  keyboardType = "default",
  autoCapitalize = "sentences",
  maxLength,
  multiline = false,
}: FormInputProps) {
  const [focused, setFocused] = useState(false);
  const iconColor = error ? "#F04438" : focused ? "#0A66FF" : "#98A2B3";

  return (
    <View className={`h-12 flex-row items-center rounded-xl border px-3.5 ${boxClass(focused, error)}`}>
      <Ionicons name={icon} size={17} color={iconColor} />
      {prefix ? <Text className="ml-2.5 text-sm font-semibold text-muted">{prefix}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#98A2B3"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        maxLength={maxLength}
        multiline={multiline}
        selectionColor="#0A66FF"
        accessibilityLabel={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`${prefix ? "ml-1.5" : "ml-2.5"} h-full flex-1 text-sm text-gray-700`}
      />
    </View>
  );
}

type SelectFieldProps = {
  value: string;
  placeholder: string;
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  onPress: () => void;
};

export function SelectField({ value, placeholder, icon, error, onPress }: SelectFieldProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value || placeholder}
      className={`h-12 flex-row items-center rounded-xl border px-3.5 active:opacity-80 ${boxClass(false, error)}`}
    >
      <Ionicons name={icon} size={17} color={value ? "#0A66FF" : error ? "#F04438" : "#98A2B3"} />
      <Text
        className={`ml-2.5 flex-1 text-sm ${value ? "text-gray-700" : "text-[#98A2B3]"}`}
        numberOfLines={1}
      >
        {value || placeholder}
      </Text>
      <Ionicons name="chevron-down" size={16} color="#667085" />
    </Pressable>
  );
}
