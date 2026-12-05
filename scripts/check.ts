// npm run check       -> steps 1-4 with LLM_MODE=mock
// npm run check:live  -> step 4 only, with LLM_MODE=live (loads .env.local)
// SPEC.md section 10. Frozen with scripts/check.*.
// Sets LLM_MODE itself and runs each tool through node, so it works the same
// in Git Bash, PowerShell and cmd on Windows.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const live = process.argv.includes("--live");
const bin = (...p: string[]) => path.join(ROOT, "node_modules", ...p);
const vitest = [bin("vitest", "vitest.mjs"), "run", "--config", path.join("scripts", "check.vitest.config.mts")];

type Step = { name: string; args: string[]; env?: Record<string, string> };

function run(step: Step): boolean {
  console.log(`\n=== ${step.name} ===`);
  const r = spawnSync(process.execPath, step.args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, ...step.env },
  });
  if (r.error) console.error(r.error.message);
  return r.status === 0;
}

let steps: Step[];

if (live) {
  if (fs.existsSync(path.join(ROOT, ".env.local"))) process.loadEnvFile(path.join(ROOT, ".env.local"));
  if (!process.env.OPENAI_API_KEY) {
    console.error("check:live needs OPENAI_API_KEY (in .env.local or the environment).");
    process.exit(1);
  }
  steps = [{ name: "4. route tests (LLM_MODE=live)", args: [...vitest, "-t", "step 4"], env: { LLM_MODE: "live" } }];
} else {
  steps = [
    // next typegen writes .next/types (LayoutProps, PageProps, route types) so a
    // fresh worktree typechecks without running next dev or next build first.
    { name: "1a. next typegen", args: [bin("next", "dist", "bin", "next"), "typegen"] },
    { name: "1b. tsc --noEmit", args: [bin("typescript", "bin", "tsc"), "--noEmit"] },
    { name: "2. eslint .", args: [bin("eslint", "bin", "eslint.js"), "."] },
    { name: "3. schema validation", args: [...vitest, "-t", "step 3"], env: { LLM_MODE: "mock" } },
    { name: "4. route tests (LLM_MODE=mock)", args: [...vitest, "-t", "step 4"], env: { LLM_MODE: "mock" } },
  ];
}

const results = steps.map((s) => ({ name: s.name, ok: run(s) }));

console.log("\n=== summary ===");
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} step(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
