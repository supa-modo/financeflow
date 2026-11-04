import React from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ACCOUNT_TYPES, type AccountType } from "../../lib/finance";

type AccountTypeBadgeProps = {
  type: AccountType;
  size?: number;
};

export function AccountTypeBadge({ type, size = 36 }: AccountTypeBadgeProps) {
  const meta = ACCOUNT_TYPES[type];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2.6,
        backgroundColor: meta.tint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={meta.icon} size={Math.round(size * 0.48)} color={meta.color} />
    </View>
  );
}
