const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);
const withCss = withNativeWind(config, { input: "./global.css" });

const cssInteropComponents = path.resolve(__dirname, "shims/css-interop-components.js");
const previousResolve = withCss.resolver.resolveRequest;

withCss.resolver.resolveRequest = (context, moduleName, platform) => {
  const request = moduleName.replace(/\\/g, "/");
  const origin = (context.originModulePath ?? "").replace(/\\/g, "/");
  const isCssInteropComponents =
    request.endsWith("react-native-css-interop/dist/runtime/components") ||
    request.endsWith("react-native-css-interop/dist/runtime/components.js") ||
    (origin.includes("react-native-css-interop/dist/runtime/") &&
      (request === "./components" || request === "./components.js"));

  if (isCssInteropComponents) {
    return { type: "sourceFile", filePath: cssInteropComponents };
  }

  if (typeof previousResolve === "function") {
    return previousResolve(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = withCss;
