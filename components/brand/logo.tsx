import React from "react";
import { Image, View, type StyleProp, type ViewStyle } from "react-native";

export const Logo = ({ width = 168, style }: { width?: number; style?: StyleProp<ViewStyle> }) => <View style={style}>
  <Image source={require("../../assets/images/logo.png")} resizeMode="contain" accessibilityLabel="FinanceFlow" accessibilityIgnoresInvertColors style={{ width, height: Math.round((width * 498) / 1907) }} />
</View>;
