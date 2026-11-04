import React from "react";
import {
  Platform,
  Text,
  TextInput,
  type StyleProp,
  type TextStyle,
} from "react-native";
import { appTextTypographyOverrides } from "../constants/typography";

type PatchedElement = React.ReactElement<{
  style?: StyleProp<TextStyle>;
  allowFontScaling?: boolean;
}>;

type Renderable = {
  render: (...args: unknown[]) => PatchedElement | null;
  __financeflowFontPatched?: boolean;
};

function patchComponent(component: Renderable) {
  if (component.__financeflowFontPatched) return;
  const original = component.render;
  component.__financeflowFontPatched = true;

  component.render = function render(this: unknown, ...args: unknown[]) {
    const origin = original.apply(this, args);
    if (origin == null || origin.props == null) return origin;

    const typography = appTextTypographyOverrides(origin.props.style);
    return React.cloneElement(origin, {
      allowFontScaling: origin.props.allowFontScaling ?? false,
      style: [origin.props.style, typography],
    });
  };
}

// Web Text.render already returns a DOM node. Patching it pushes a style
// array and allowFontScaling onto that node and crashes the page.
if (Platform.OS !== "web") {
  patchComponent(Text as unknown as Renderable);
  patchComponent(TextInput as unknown as Renderable);
}
