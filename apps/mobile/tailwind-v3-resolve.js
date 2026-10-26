// nativewind is hoisted to the monorepo root, where tailwindcss@4 (for web) also
// lives, so its `require("tailwindcss")` picks up v4 and fails. Resolve every
// tailwindcss import from this app instead, where tailwindcss@3 is installed.
// Loaded by metro.config.js and, via NODE_OPTIONS, by the Tailwind CLI process
// that nativewind forks.
const Module = require("module");

const resolveFilename = Module._resolveFilename;

Module._resolveFilename = function (request, parent, isMain, options) {
  if (request === "tailwindcss" || request.startsWith("tailwindcss/")) {
    return resolveFilename.call(this, request, parent, isMain, {
      ...options,
      paths: [__dirname],
    });
  }
  return resolveFilename.call(this, request, parent, isMain, options);
};
