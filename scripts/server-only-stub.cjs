/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS preload, loaded with `tsx --require`. */
// Lets command-line scripts (run with tsx, outside Next.js) load server modules that start with
// `import "server-only"`. Next.js supplies that package inside the app; here it is a no-op.
const Module = require("node:module");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === "server-only") return require.resolve("./server-only-stub.cjs");
  return resolve.call(this, request, ...rest);
};
