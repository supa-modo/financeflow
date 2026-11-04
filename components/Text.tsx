import React from "react";
import { Platform, Text as RNText, type TextProps } from "react-native";
import { cssInterop } from "nativewind";
import {
  appTextTypographyOverrides,
  fontWeightFromClassName,
} from "../constants/typography";

const androidTextMetrics =
  Platform.OS === "android" ? ({ includeFontPadding: false } as const) : null;

function Text({
  style,
  allowFontScaling,
  className,
  ...rest
}: TextProps & { className?: string }) {
  const classWeight = fontWeightFromClassName(className);
  const typography = appTextTypographyOverrides(
    classWeight ? [style, { fontWeight: classWeight }] : style
  );
  return (
    <RNText
      allowFontScaling={allowFontScaling ?? false}
      className={className}
      {...rest}
      style={[style, androidTextMetrics, typography]}
    />
  );
}

cssInterop(Text, { className: "style" });

export { Text };
