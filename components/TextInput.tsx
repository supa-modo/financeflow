import React from "react";
import {
  Platform,
  TextInput as RNTextInput,
  type TextInputProps,
} from "react-native";
import { cssInterop } from "nativewind";
import {
  appTextTypographyOverrides,
  fontWeightFromClassName,
} from "../constants/typography";

const androidInputMetrics =
  Platform.OS === "android"
    ? ({ includeFontPadding: false, textAlignVertical: "center" } as const)
    : ({ textAlignVertical: "center" } as const);

const TextInput = React.forwardRef<
  React.ComponentRef<typeof RNTextInput>,
  TextInputProps & { className?: string }
>(
  function TextInput({ style, className, ...rest }, ref) {
    const classWeight = fontWeightFromClassName(className);
    const typography = appTextTypographyOverrides(
      classWeight ? [style, { fontWeight: classWeight }] : style
    );
    return (
      <RNTextInput
        ref={ref}
        allowFontScaling={false}
        className={className}
        {...rest}
        style={[style, androidInputMetrics, typography]}
      />
    );
  }
);

cssInterop(TextInput, { className: "style" });

export { TextInput };
