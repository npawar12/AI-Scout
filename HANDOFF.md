# HANDOFF

Section 6, first 2-hour block. SPEC.md is the contract and is unchanged. B is offline, so A's session also did B's hour-1 scaffold (except design tokens, `app/globals.css` content and `/styleguide`).

## Done

- Group 1: `AGENTS.md` (heading + Section 10 starter block + the frontend-design/SPEC precedence line) and `CLAUDE.md` (loads `@AGENTS.md`; bans Co-Authored-By / "Generated with" lines).
- Moved to `C:\dev\ai-scout`.
- Group 2 (approved by A): `lib/schemas.ts` (Section 4 block + API-table schemas and types), fixtures for personas `compe-junior` and `cs-senior`.
  - `fixtures/launches.json`: 12 real Show HN launches (28 Nov to 4 Dec). Hype: 5 low, 3 medium, 2 high (OpenDB Books, Pump Up), 2 unknown (Fewer, Turaen). Fixture text is for building only.
  - `fixtures/verdicts.<id>.json`: clean post-processed output, used by UI lanes.
  - `fixtures/model-verdicts.<id>.json`: raw model output for mock mode = clean + 3 traps (Pump Up worth_it, launchId `hn-00000000`, stepId `s9`).
- Persona chip text: `lib/prompts/personas.ts` (`PERSONAS`, `getPersona`). **Owned by the prompts lane, not frozen**: SPEC section 3 says we tune persona text if verdicts aren't convincing. It sits in `lib/prompts/` (not `lib/personas.ts` as first proposed) because SPEC section 10 gives the prompts lane only `lib/prompts/`, and the reviewer fails diffs outside a lane's paths.
- Scaffold: Next.js 16.5.0 (App Router, TS, Tailwind 4, ESLint, no src dir), shadcn (Radix base, Nova preset, neutral, CSS variables) with the 10 Section 4 components, plus `openai`, `zod`, `tsx`, `vitest`, `@playwright/test`, `@axe-core/playwright`; Chromium installed. shadcn also brought `cn`, `shadcn`, `radix-ui`, `class-variance-authority`, `tw-animate-css` (its own runtime). `@types/node` bumped ^20 to ^22 to satisfy vitest 5 (Node is 22).
- `.claude/settings.json`: attribution off (`attribution` object + legacy `includeCoAuthoredBy: false`).
- Git: `main`, origin `https://github.com/npawar12/AI-Scout.git` (empty), repo-local author Neeraj Pawar.
- Group 3: `npm run check` passes.
  - `scripts/check.ts` runs: next typegen, `tsc --noEmit`, `eslint .`, vitest step 3 (schemas), vitest step 4 (routes, `LLM_MODE=mock`). `--live` runs step 4 only with `LLM_MODE=live`, loading `.env.local`.
  - `scripts/check.test.ts` holds the tests; `scripts/check.vitest.config.mts` the config. All under the frozen `scripts/check.*`.
  - Route tests skip until the route files exist. Verified with throwaway stubs (deleted): 12 route tests pass on a correct stub; removing the hype cap fails with a clear message.
  - Mock contract for lane api (also at the top of `scripts/check.test.ts`): mock reads `fixtures/` for everything; `/api/profile` with a persona's exact text returns `fixtures/profile.<id>.json`; `/api/verdicts` post-processes `fixtures/model-verdicts.<id>.json` and must equal `fixtures/verdicts.<id>.json`; the cap sets `verdict: "maybe"` and `setupSteps: null`; handlers take a standard `Request`; bad input gives non-200 `{ error }`; both POST routes export `maxDuration = 60`.
  - Live mode reads `data/launches.json`.
- `package.json` scripts: `check`, `check:live`, `snapshot` (scripts/snapshot.ts), `verdicts:cache` (scripts/verdicts-cache.ts), `shots` (scripts/shots.ts). The last three point at files not written yet; added now because package.json freezes.

- `cn` package verified official: published by GitHub Actions trusted publishing from `github.com/shadcn-ui/cn` with SLSA provenance, maintainer shadcn, about 27M downloads/week, and the official registry item `ui.shadcn.com/r/styles/radix-nova/utils.json` lists `cn` as its dependency (`lib/utils.ts` = `export { cn } from "cn"`). Kept.
- `app/layout.tsx` wired: `ThemeProvider` (next-themes, `attribute="class"`, default system), `TooltipProvider`, `<Toaster />`, Geist Sans as `--font-sans` (what shadcn's globals.css expects) and Geist Mono as `--font-geist-mono`, title "AI Scout". `next build` passes.

## Frozen files, addition to SPEC section 10

SPEC.md is frozen, so this addition lives here: **`app/layout.tsx` is frozen as of hour 1.** It is in no lane's paths, so any later change to it escalates.

## API budget and key

- OpenAI API budget: **$25 hard limit, alert at $15.** Keep live calls minimal and reuse cached results (`data/launches.json`, `data/verdicts.<id>.json`).
- A adds `OPENAI_API_KEY` to `.env.local` around checkpoint 2. Until then, build everything in mock mode and don't block on the key.

## Needs API key

Work that truly needs the key; do it after A adds it, in this order:

1. (none yet)

## Open

1. **B's hour-1 items still open**: design tokens in `app/globals.css` (currently shadcn Nova defaults), `/styleguide`, `scripts/shots.ts` (frozen, so it must land in hour 1).
2. `next.config.ts` has create-next-app 16.5 defaults `cacheComponents: true` and `partialPrefetching: true`. Left as is; lanes may hit Suspense requirements for dynamic data.
3. `.env.local` does not exist yet (A adds `OPENAI_API_KEY` around checkpoint 2; also needs `LLM_MODE`). Vercel: Preview `LLM_MODE=mock`, Production `LLM_MODE=live` + key.
4. Preview mode (Vercel preview vs localhost fallback) not decided; B was to decide in the first 15 minutes.

## Next steps

1. Push to origin/main (A approved).
2. Group 4: confirm OpenAI model name, web search tool type string and zod structured-output helper from current docs. Report before writing OpenAI code.
3. Build in mock mode without the key: routes, hype cap, id filtering, `npm run snapshot` code, `npm run verdicts:cache` code. Anything that needs a real call goes under "Needs API key".
4. Group 5: permission allowlist for unattended lanes; read `claude -p` and `codex exec` help for `scripts/review.sh` (codex is not installed on this machine yet).
5. Group 6: create the 5 worktrees from Section 10 after the push.

Stop for A to check after each group. Don't touch B's design files (`app/globals.css` tokens, `components/ui/`, `/styleguide`).
