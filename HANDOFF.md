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

## Group 4: OpenAI facts (checked 5 Dec against developers.openai.com docs and the installed SDK, openai 7.71.0). Approved by A.

**Model decision (A):** `lib/llm.ts` exports `MODEL = process.env.OPENAI_MODEL ?? "gpt-6.2-sol"`. Scripts that call OpenAI outside `lib/llm.ts` (the snapshot) use the same env var and default.
- Final `npm run verdicts:cache` run: `OPENAI_MODEL=gpt-6.2-astra`, no code change.
- Bulk re-runs while tuning prompts: `OPENAI_MODEL=gpt-6-luna`.

| Item | Value | Source |
| --- | --- | --- |
| Flagship model | `gpt-6.2-astra`: $8 in / $40 out per 1M tokens | Models + Pricing pages |
| Balanced model | `gpt-6.2-sol`: $2 / $10 | same |
| Cost-sensitive model | `gpt-6-luna`: $0.10 / $0.50 | same |
| `MODEL` | **`gpt-6.2-sol`** (A approved), overridable with `OPENAI_MODEL`. All three support web search, structured outputs and image input. | |
| Web search tool | `tools: [{ type: "web_search" }]` (SDK also accepts `"web_search_2025_08_26"`; `web_search_preview` is legacy) | Web search guide + SDK `WebSearchTool` |
| Web search price | $10 per 1k calls + search content tokens at model rates | Pricing page |
| Source URLs | `include: ["web_search_call.action.sources"]` gives every URL consulted; `message` content `annotations` of `type: "url_citation"` give `url`, `title`, `start_index`, `end_index` | Web search guide |
| Structured outputs | `import { zodTextFormat } from "openai/helpers/zod"`; `client.responses.parse({ model, input, text: { format: zodTextFormat(Schema, "name") } })` then `response.output_parsed` | Structured outputs guide + SDK `helpers/zod` |
| Image input | content item `{ type: "input_image", image_url: "data:image/png;base64,...", detail: "auto" }` | SDK `ResponseInputImage` (docs page not fetched) |
| Reasoning effort | astra/sol: `low` to `max`; terra/luna also allow `none` | Models page |
| Web search + json_schema in one call | Not documented either way; SPEC already uses two calls, so it doesn't matter | |

**Cost estimate with `gpt-6.2-sol`** (rough): a verdict call (profile + 20 launches, about 8k in / 3k out) is about $0.05. A profile call is under $0.01. A snapshot (20 launches × one web-search call + one structuring call) is about $1. So $25 covers 1-2 snapshots, about 50 tuning runs and testers with room to spare. `gpt-6.2-astra` is about 4x the cost.

## Group 5: reviewer script and permissions

**`scripts/review.sh`** (frozen). Flags were checked against `claude --help` (Claude Code 2.1.318) and `codex exec --help` (@openai/codex 0.174.0, run once through npx; codex is not installed globally yet). How it works:
- Finds the lane from the branch name `lane/<lane>` (override with `LANE=`) and runs `git fetch origin main`.
- **Mechanical check first:** any changed file that is frozen, or outside the lane's paths, prints `FAIL` without calling a model. Every lane may append to `ESCALATIONS.md`.
- **Then a headless reviewer** gets the SPEC section 10 reviewer prompt verbatim, plus the lane context, `git diff origin/main...HEAD`, and `.shots/*.png` for UI lanes:
  - Claude: `claude -p --model sonnet --tools "Read,Grep,Glob" --allowedTools "Read,Grep,Glob" --permission-mode dontAsk --setting-sources project --no-session-persistence --output-format text`, with the prompt on stdin.
  - Codex, used when Claude fails or `REVIEWER=codex`: `codex exec --sandbox read-only --ephemeral --output-last-message <file> [-i shot.png ...]`, with the prompt on stdin.
- **Exit codes:** 0 PASS, 1 FAIL, 2 could not review (treat as an escalation).
- **Run it as:** `bash scripts/review.sh`
- **Tested in `scout-api`** with throwaway commits, since reset; nothing was pushed:
  - A diff touching `app/globals.css` and an unowned file gave a mechanical `FAIL` naming both.
  - A clean in-lane diff got `PASS` from the Sonnet reviewer in about 8 s.
  - The Codex path is untested because codex isn't installed.
- `.gitattributes` keeps `*.sh` at LF, so Git Bash can run it in fresh worktrees.

**Permissions (`.claude/settings.json`, every Claude lane and worktree inherits it):**
- **Allow:**
  - the npm scripts;
  - `npx tsc/eslint/vitest/tsx`;
  - read-only git, plus add, commit, fetch, `rebase origin/main`;
  - the three section 10 pushes (`--force-with-lease -u origin HEAD`, `-u origin HEAD`, `origin HEAD:main`);
  - `bash scripts/review.sh`.
- **Deny:**
  - force pushes (`--force`, `-f`, `+refspec`, and `--force-with-lease` to main);
  - branch deletes on the remote;
  - `npm install/i/add/uninstall/update <pkg>` and `npx shadcn`;
  - edits to every frozen file and to `.claude/settings.json`;
  - reading `.env*`.
- **Edits:** start Claude lanes with `--permission-mode acceptEdits`, so edits inside the worktree go through without prompts. Anything not allowlisted still prompts.
- **Not denied yet:** `app/globals.css` and `scripts/shots.ts`, because B still has to write them in hour 1. Add them to the deny list after B lands them.
- **Codex lanes** don't read this file. They rely on Codex's sandbox (see "Starting lanes").

## Group 6: worktrees

Created from `origin/main` (b9349d0) with SPEC section 10's commands. Dependencies were installed with `npm ci`, which installs exactly from the lockfile. `npm install <args>` is denied by the allowlist. `npm run check` passes in `scout-api`. No `.env.local` yet.

| Worktree | Branch |
| --- | --- |
| `C:\dev\scout-data` | `lane/data` |
| `C:\dev\scout-api` | `lane/api` |
| `C:\dev\scout-ui-feed` | `lane/ui-feed` |
| `C:\dev\scout-ui-hype` | `lane/ui-hype` |
| `C:\dev\scout-prompts` | `lane/prompts` |

When A adds `.env.local`, copy it into each worktree from Git Bash, one command per worktree:

```bash
cp /c/dev/ai-scout/.env.local /c/dev/scout-data/.env.local
cp /c/dev/ai-scout/.env.local /c/dev/scout-api/.env.local
cp /c/dev/ai-scout/.env.local /c/dev/scout-ui-feed/.env.local
cp /c/dev/ai-scout/.env.local /c/dev/scout-ui-hype/.env.local
cp /c/dev/ai-scout/.env.local /c/dev/scout-prompts/.env.local
```

## Starting lanes data and api (SPEC section 10)

| Lane | Agent / model | Fallback |
| --- | --- | --- |
| `api` | Claude Opus | Codex |
| `data` | Codex, strongest model on A's plan | Claude Sonnet |

SPEC says to start the second lane about 20 minutes after the first.

**api** (Git Bash):

```bash
cd /c/dev/scout-api
claude --model opus --permission-mode acceptEdits -n lane-api
```

**data**: install and log in to Codex once, then start it in the worktree. It needs:
- `--add-dir` for the main repo's `.git`, because a worktree's commits are written there;
- network access for `git push`, HN and later OpenAI.

Pick the strongest model with `/model`.

```bash
npm install -g @openai/codex
codex login
cd /c/dev/scout-data
codex --sandbox workspace-write --ask-for-approval on-request --add-dir C:/dev/ai-scout/.git -c sandbox_workspace_write.network_access=true
```

If Codex's sandbox can't start `claude -p` for `scripts/review.sh`, it asks for approval; approve it, or run the review as `REVIEWER=codex bash scripts/review.sh`. The data lane's fallback is `claude --model sonnet --permission-mode acceptEdits -n lane-data` in the same worktree.

Starter prompts:

**api starter prompt:**

```text
Lane: api. Build lib/llm.ts, lib/prompts/, and the three routes in SPEC.md section 4.
Support LLM_MODE live, mock and demo. Apply the hype cap and the id filtering in code.
Done when npm run check and npm run check:live both pass for both personas.

Notes for this run (also read HANDOFF.md):
- The mock contract is at the top of scripts/check.test.ts and npm run check enforces it. Route tests skip until your route files exist, so make sure they run and pass.
- lib/llm.ts exports MODEL = process.env.OPENAI_MODEL ?? "gpt-6.2-sol". Use the OpenAI call shapes in HANDOFF.md "Group 4" (zodTextFormat + client.responses.parse, input_image for screenshots). Don't use model knowledge for these.
- lib/prompts/personas.ts already exists. Keep PERSONAS and getPersona; check.test.ts imports them.
- live reads data/launches.json; demo reads data/verdicts.<personaId>.json. Neither exists yet: return non-200 { error } when the file is missing.
- There is no OPENAI_API_KEY yet. Do not run npm run check:live and make no live calls.
- Your diff creates lib/prompts/ and check:live can't run yet, so this lane escalates instead of merging: when npm run check passes, push the branch and run bash scripts/review.sh. On PASS, append an ESCALATIONS.md entry (Blocked on: A's approval of lib/prompts/ and check:live, which needs the API key) and stop. Do not run the merge line.
```

**data starter prompt:**

```text
Lane: data. Build scripts/snapshot.ts and lib/sources/hn.ts per SPEC.md sections 3, 4 and 5.
Output data/launches.json that passes LaunchSchema, with about 20 launches from the last 7 days.
Evidence gathering and HypeScore structuring are two separate OpenAI calls.
Every evidence item must carry a URL returned by the search; fewer than 2 items means level "unknown".
Done when npm run snapshot writes a valid file and npm run check passes.

Notes for this run (also read HANDOFF.md):
- There is no OPENAI_API_KEY yet. Do not run npm run snapshot and make no OpenAI calls. Write the code so the parts without OpenAI (HN fetching and parsing, keeping only evidence URLs that appear in the search call's returned sources, the fewer-than-2-means-unknown rule, wrapper_risk needs a diyPrompt, schema validation) can be exercised with npx tsx on real HN data, and do that.
- Use the OpenAI call shapes in HANDOFF.md "Group 4": tools [{ type: "web_search" }] with include ["web_search_call.action.sources"] for evidence, then zodTextFormat + client.responses.parse for the HypeScore. Model: process.env.OPENAI_MODEL ?? "gpt-6.2-sol". Don't import lib/llm.ts (lane api owns it and it isn't merged).
- The script must never write data/launches.json unless every launch passes LaunchSchema and the hype rules, and must not hand-write any hype output. Keep live calls minimal: the API budget is $25.
- Done for now = code complete, npm run check passes, review PASS, merge line run. Then append one ESCALATIONS.md line: "[data] merged; npm run snapshot needs the API key" and stop.
```

**data follow-up prompt (after lane api merges):**

```text
Lane: data, part 2. Write scripts/verdicts-cache.ts for npm run verdicts:cache: for each persona in lib/prompts/personas.ts, build the profile and verdicts through the same code the live routes use (lib/llm.ts, lib/prompts/), against data/launches.json, and write data/verdicts.<personaId>.json only if it passes the schemas and verdict rules. Don't run it (needs the API key). Same loop, review and merge line as before.
```

## Needs API key

Work that truly needs the key; do it after A adds it, in this order:

1. Copy `.env.local` into each worktree (commands in Group 6).
2. `npm run snapshot` in lane data writes `data/launches.json` (about $1). Then curate the feed.
3. `npm run check:live` in lane api for both personas, then A approves the api escalation and lane api runs the merge line.
4. Lane prompts: tune with `OPENAI_MODEL=gpt-6-luna` for bulk runs and `check:live` for the before and after tables.
5. Final `OPENAI_MODEL=gpt-6.2-astra npm run verdicts:cache`.

## Open

1. **B's hour-1 items still open**: design tokens in `app/globals.css` (currently shadcn Nova defaults), `/styleguide`, `scripts/shots.ts` (frozen, so it must land in hour 1).
2. `next.config.ts` has create-next-app 16.5 defaults `cacheComponents: true` and `partialPrefetching: true`. Left as is; lanes may hit Suspense requirements for dynamic data.
3. `.env.local` does not exist yet (A adds `OPENAI_API_KEY` around checkpoint 2; also needs `LLM_MODE`). Vercel: Preview `LLM_MODE=mock`, Production `LLM_MODE=live` + key.
4. Preview mode (Vercel preview vs localhost fallback) not decided; B was to decide in the first 15 minutes.

## Next steps

1. A starts lane api, then lane data about 20 minutes later (see "Starting lanes").
2. Lanes build in mock mode. Anything that needs a real call goes under "Needs API key".
3. B (or A covering): design tokens, `/styleguide`, `scripts/shots.ts`; then add `app/globals.css` and `scripts/shots.ts` to the deny list in `.claude/settings.json`.
4. Lanes ui-feed (after checkpoint 1) and ui-hype (after the first ui-feed merge); prompts after api merges.

Stop for A to check after each group. Don't touch B's design files (`app/globals.css` tokens, `components/ui/`, `/styleguide`).
