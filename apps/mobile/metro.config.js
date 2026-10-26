const path = require("path");

// Must run before nativewind loads; see tailwind-v3-resolve.js.
const tailwindV3Resolve = path.resolve(__dirname, "tailwind-v3-resolve.js");
require(tailwindV3Resolve);
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ""} --require ${tailwindV3Resolve}`;

const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Enable resolving workspace packages from monorepo root
config.resolver.nodeModulesPaths = [
  require("path").resolve(__dirname, "node_modules"),
  require("path").resolve(__dirname, "../../node_modules"),
];

module.exports = withNativeWind(config, { input: "./global.css" });
