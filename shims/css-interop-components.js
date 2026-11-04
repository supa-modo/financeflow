"use strict";
"use client";

/**
 * NativeWind's component map reads React Native's ImageBackground export,
 * which now prints a deprecation warning on every launch. This app does not
 * use ImageBackground, so the rest of the map is loaded without that export.
 */
const reactNative = require("react-native");
const api = require("react-native-css-interop/dist/runtime/api");

api.cssInterop(reactNative.Image, { className: "style" });
api.cssInterop(reactNative.Pressable, { className: "style" });
api.cssInterop(reactNative.Switch, { className: "style" });
api.cssInterop(reactNative.Text, { className: "style" });
api.cssInterop(reactNative.TouchableHighlight, { className: "style" });
api.cssInterop(reactNative.TouchableOpacity, { className: "style" });
api.cssInterop(reactNative.TouchableWithoutFeedback, { className: "style" });
api.cssInterop(reactNative.View, { className: "style" });
api.cssInterop(reactNative.ActivityIndicator, {
  className: { target: "style", nativeStyleToProp: { color: true } },
});
api.cssInterop(reactNative.StatusBar, {
  className: { target: false, nativeStyleToProp: { backgroundColor: true } },
});
api.cssInterop(reactNative.ScrollView, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});
api.cssInterop(reactNative.TextInput, {
  className: { target: "style", nativeStyleToProp: { textAlign: true } },
});
api.remapProps(reactNative.FlatList, {
  className: "style",
  ListFooterComponentClassName: "ListFooterComponentStyle",
  ListHeaderComponentClassName: "ListHeaderComponentStyle",
  columnWrapperClassName: "columnWrapperStyle",
  contentContainerClassName: "contentContainerStyle",
});
api.remapProps(reactNative.KeyboardAvoidingView, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});
api.remapProps(reactNative.VirtualizedList, {
  className: "style",
  ListFooterComponentClassName: "ListFooterComponentStyle",
  ListHeaderComponentClassName: "ListHeaderComponentStyle",
  contentContainerClassName: "contentContainerStyle",
});

try {
  const SafeAreaView = require("react-native-safe-area-context").SafeAreaView;
  api.cssInterop(SafeAreaView, { className: "style" });
} catch {
  // Safe area is optional for this map.
}
