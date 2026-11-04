import React from "react";
import { Image } from "react-native";

const logo = require("../../assets/images/logo.png");

const LOGO_ASPECT = 1200 / 300;

export function FinanceFlowLogo({ height = 44 }: { height?: number }) {
  return (
    <Image
      source={logo}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="FinanceFlow"
      style={{ width: height * LOGO_ASPECT, height }}
    />
  );
}
