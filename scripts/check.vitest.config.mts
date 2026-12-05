// Vitest config for npm run check (frozen with scripts/check.*).
import path from "node:path";
import { defineConfig } from "vitest/config";

const ROOT = process.cwd();

export default defineConfig({
  resolve: {
    alias: [{ find: /^@\//, replacement: ROOT.replace(/\\/g, "/") + "/" }],
  },
  test: {
    root: ROOT,
    include: [path.join("scripts", "check.test.ts").replace(/\\/g, "/")],
    environment: "node",
    testTimeout: 30_000,
  },
});
