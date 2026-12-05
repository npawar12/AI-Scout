# AI Scout

AI Scout reads this week's AI launches for you and tells you which one or two would change a specific step of your work, which to skip, and which are hype.

**Deadline:** Sunday 00:30. **Deliverable:** 2-minute video plus repo and live URL. **Track:** Entrepreneurial Innovation ("solve a repeat problem for a clear customer and show why they would adopt").

## 1. Customer and proof

**Customer:** a CS or engineering student at UMD who codes, studies and job-hunts, and currently keeps up with AI by scrolling X, Reddit and Discord.

**Repeat problem:** every week there are dozens of new AI tools; deciding which matter costs time, and most of the answer is "none of these".

**Why they adopt:**
- Paste one sentence or a dock screenshot; no account, no form.
- Most verdicts are Skip, with a reason. That is the relief.
- Hype check shows evidence and, for wrappers, the plain prompt that does the same job.

**Adoption proof, in two halves:**

| Half | When | What | Needs the app |
| --- | --- | --- | --- |
| Baseline | Early Saturday afternoon | B times 2–3 people: "find which of this week's AI launches are worth trying, your usual way". Cap 10 minutes. Record minutes, what they picked, one quote. | No |
| AI Scout | After 18:30 | The same people plus any extras use the live URL. Record minutes, whether they agree with the top verdict, "would you use this weekly?", one quote. | Yes |

- Target 3–5 testers. Report the real count in the video ("3 students").
- If no testers show up, A and B do both halves themselves and the video says "self-test by the two builders". Never present a self-test as user data.
- These numbers replace the UK worker statistics, which describe a different population.

## 2. Scope

| Feature | Status | Notes |
| --- | --- | --- |
| Workflow profile | Build live | Text first; dock screenshot in the same call. Two preset personas as one-click chips. |
| Launch feed | Snapshot | About 20 launches from the last 7 days, fetched by script, hand-pruned, committed as JSON. |
| Hype check | Precomputed | Runs in the snapshot script, 4 checks, stored on each launch. |
| Verdict + setup steps | Build live | One call: profile plus all launches in, one verdict per launch out. Setup steps only for Worth it. |
| Skipped counter | Build live | Computed in the UI. |
| Weekly digest | Mock only | One static screen: "Your 1 thing this week, 19 skipped". Shows the repeat loop. |
| Feedback taps, share card, accounts, email, Discord bot | Cut | |

**Cut order if behind:** screenshot input, then live web search for hype (hand-write evidence with URLs for the 20 launches), then setup steps. Never cut: profile from text, feed, verdicts, hype badge, the test.

## 3. Hype check

| Check | How | Status |
| --- | --- | --- |
| What others say | HN comment thread for the launch, plus web search for Reddit and reviews | Precomputed |
| Inspect the product | Web search of the product's docs and pricing page: which model, is there an API, waitlist only | Precomputed |
| Substance | GitHub stars and last commit if a repo exists (public REST, no key needed at this volume) | Precomputed |
| DIY alternative | Model writes the plain ChatGPT prompt that does the same job | Precomputed |
| Test it itself | Run the DIY prompt and compare with the product's output | By hand for the one launch featured in the video; labelled as such |
| Fake buzz, track over time, price vs value | | Cut; listed under "next" |

**Rules:**
- Every evidence item carries a URL. No URL, no claim.
- Fewer than 2 evidence items gives `level: "unknown"`, shown as "Not enough evidence yet", never High.
- Wording is "wrapper risk", not "is a wrapper". These are real products with real makers.
- `level: "high"` caps the verdict at Maybe. The cap is applied in code, not in the prompt.
- **The feed may be hand-curated. Verdict and hype output are never hand-edited.** If the personas do not produce a convincing Worth it, change the persona text or the feed and re-run. Cached demo verdicts come only from `npm run verdicts:cache`.

## 4. Architecture

Next.js (App Router) + TypeScript + Tailwind + shadcn/ui on Vercel. Official `openai` npm SDK, Responses API, structured outputs with zod. No database; profile lives in `localStorage`. The app's runtime calls use a separate OpenAI API key (budget $100, hard spend limit set), unrelated to your Codex plans.

Two paths:

1. **Offline, `npm run snapshot`** (run by hand, output committed): fetch launches → for each launch gather evidence with OpenAI's built-in web search → a second call with no tools turns the evidence into a `HypeScore` → write `data/launches.json`.
2. **Online, per user:** `POST /api/profile` → `POST /api/verdicts`. Two LLM calls total.

Evidence gathering and structuring are separate calls on purpose: a tool call combined with strict JSON output is the most likely thing to break.

**Confirm in the OpenAI docs in hour 1, not from an agent's memory:** current model names (one `MODEL` constant in `lib/llm.ts`), the web search tool's type string, and the zod helper for structured outputs.

**Modes (env var `LLM_MODE`):** `live` calls OpenAI. `mock` returns fixtures; used by `npm run check`. `demo` returns `data/verdicts.<persona>.json` for the two preset personas; used as video fallback and after submission.

**Vercel previews:** every push to a `lane/*` branch gets its own preview URL. Set `LLM_MODE=mock` for the Preview environment so previews need no API key; set `LLM_MODE=live` and the key for Production only.

### Dependencies (all installed in hour 1; `package.json` is then frozen)

| Purpose | Packages |
| --- | --- |
| App | `next`, `react`, `react-dom`, `typescript`, `tailwindcss` (from `create-next-app`, with ESLint) |
| UI | shadcn/ui components: `button`, `card`, `badge`, `tabs`, `dialog`, `tooltip`, `skeleton`, `textarea`, `input`, `sonner`; `lucide-react` for icons; `next-themes` for light/dark |
| Fonts | Geist Sans and Geist Mono through `next/font` (no extra package) |
| LLM and data | `openai`, `zod` |
| Scripts | `tsx` (runs `scripts/*.ts`) |
| Tests | `vitest` (schema and route tests) |
| Screenshots | `@playwright/test`, `@axe-core/playwright`, plus `npx playwright install chromium` on each machine |

No animation library: motion is CSS only. Adding anything not in this table is an escalation.

### Schemas (`lib/schemas.ts`)

Strict structured outputs require every field to be present, so use `.nullable()`, never `.optional()`.

```ts
import { z } from "zod";

export const ProfileSchema = z.object({
  role: z.string(),                       // "CompE junior, UMD"
  tools: z.array(z.string()),             // ["VS Code", "ChatGPT", "Notion"]
  steps: z.array(z.object({               // recurring workflow steps
    id: z.string(),                       // "s1", "s2"...
    label: z.string(),                    // "Turn lecture recordings into notes"
    toolsUsed: z.array(z.string()),
  })),
  painPoints: z.array(z.string()),
});

export const EvidenceSchema = z.object({
  check: z.enum(["community", "product", "substance"]),
  claim: z.string(),                      // one sentence
  url: z.string(),
  sentiment: z.enum(["positive", "negative", "neutral"]),
});

export const HypeScoreSchema = z.object({
  level: z.enum(["low", "medium", "high", "unknown"]),
  oneLine: z.string(),
  flags: z.array(z.enum([
    "wrapper_risk", "waitlist_only", "unbacked_claims",
    "duplicates_existing", "no_hands_on_users", "privacy_unclear",
  ])),
  evidence: z.array(EvidenceSchema),
  diyPrompt: z.string().nullable(),       // set when wrapper_risk is flagged
});

export const LaunchSchema = z.object({
  id: z.string(),                         // "hn-41234567"
  source: z.enum(["hn", "producthunt", "manual"]),
  name: z.string(),
  tagline: z.string(),
  description: z.string(),
  url: z.string(),
  docsUrl: z.string().nullable(),
  discussionUrl: z.string().nullable(),
  launchedAt: z.string(),                 // ISO date
  points: z.number().nullable(),
  hype: HypeScoreSchema,
});

export const VerdictSchema = z.object({
  launchId: z.string(),
  verdict: z.enum(["worth_it", "maybe", "skip"]),
  stepId: z.string().nullable(),          // must match a Profile.steps id, else null
  reason: z.string(),                     // max two sentences
  setupSteps: z.array(z.string()).nullable(), // only for worth_it
});
```

### API routes

| Route | Request | Response |
| --- | --- | --- |
| `POST /api/profile` | `{ text: string \| null, imageBase64: string \| null }` | `Profile` |
| `GET /api/launches` | none | `{ snapshotAt: string, launches: Launch[] }` |
| `POST /api/verdicts` | `{ profile: Profile, personaId: string \| null }` | `{ verdicts: Verdict[] }` |

Errors are always `{ error: string }` with a non-200 status. Set `export const maxDuration = 60` on the two POST routes. After the verdict call, code drops any verdict whose `launchId` or `stepId` does not exist and applies the hype cap.

## 5. Data sources

**Hacker News (Algolia), primary.** Free, no key.
- Launches: `https://hn.algolia.com/api/v1/search?tags=show_hn&query=AI&numericFilters=created_at_i>UNIX_TS,points>20`
- Comments: `https://hn.algolia.com/api/v1/items/STORY_ID` returns the full thread.
- Limits: 1,000 results per query. A cap of 10,000 requests per hour per IP is widely quoted but not in official docs; the snapshot makes under 50 requests.
- Weakness: skews toward developer tools. Fine for this customer.

**Product Hunt (GraphQL v2), optional.** A free developer token gives read access.
- The docs say no commercial use without contacting them. Fine for a hackathon snapshot; keep it out of the business plan.
- Rate limit is by query complexity, about 6,250 points per 15 minutes.
- Maker and commenter details are reported as redacted, so it cannot support a "who is praising this" check.
- Confirm the topic filter in their API explorer before writing code.
- If the token is not working in 20 minutes, skip it and add 5 consumer AI launches by hand with `source: "manual"`.

**Hand-added launches:** 3 to 5 major ones (for example a new ChatGPT, Cursor or NotebookLM feature) so the feed has names the customer knows. RSS fetchers are cut.

**Web search:** needed only for the hype check (Reddit threads, independent reviews, the product's docs and pricing page). Use OpenAI's built-in web search tool in the snapshot script. No separate search vendor. X is not covered; do not claim it is.

## 6. Schedule

Clock times are Saturday. **A** = Neeraj (data, API, prompts). **B** = friend (UI, testers, video). Lanes and models are in Section 10.

| Time | A | B |
| --- | --- | --- |
| First 2 h, together | Repo, `SPEC.md`, `AGENTS.md`, `CLAUDE.md`, `lib/schemas.ts`, fixtures with real launch names, `npm run check`, OpenAI key with spend limit, worktrees | **First 15 min: message group chats, book 3–5 testers into two slots (afternoon baseline, 19:00 AI Scout); confirm B can open a Vercel preview URL (see "Preview fallback" in Section 10).** Then scaffold Next.js, install every dependency in Section 4, deploy to Vercel, set design tokens and build `/styleguide` (Section 11), `npm run shots` |
| **Checkpoint 1** | 5-minute click-through, read `ESCALATIONS.md`, B approves `/styleguide`, tag `demo-ok-1` | |
| Next 3 h | Start lanes `data` and `api`; review escalations; curate the feed by hand | Start lane `ui-feed`; **time the baseline with 2–3 people**; start lane `ui-hype` after the first UI merge |
| **Checkpoint 2, about 15:00** | Click-through, escalations, tag `demo-ok-2` | 10-minute design review against Section 11 |
| Next 3 h | Lane `prompts` (A in the loop): tune on both personas, `npm run check:live` | Hype panel, skipped counter, digest mock; swap fixtures for real routes |
| **18:30 hard cutoff, Checkpoint 3** | End-to-end on the deployed URL: sentence → profile → verdicts with hype badges. Fable review of main. Tag `demo-ok-3`. | 10-minute design review against Section 11, at 1440 px and on a phone |
| 18:30–21:00 | Fix what testers hit; `npm run verdicts:cache`; by-hand "test it itself" for the featured launch | **Run the AI Scout half with testers on the live URL**; record numbers and quotes |
| **21:00 freeze** | Bug fixes only. No lanes running unattended. | |
| 21:00–23:00 | Screen-record segments | Edit video, write submission text |
| 23:30 | Submit. The last hour is buffer. | |

- If end-to-end is not working at 18:30: stop adding, set `LLM_MODE=demo`, record from cached verdicts and say so.
- If you have fewer than 12 hours: apply the Section 2 cut order from the top; 18:30 and 21:00 do not move.

## 7. Demo video (2:00)

| Time | Shot | Line |
| --- | --- | --- |
| 0:00–0:15 | Sped-up scrolling of an AI feed | "We timed N UMD students deciding which of this week's AI launches were worth trying. Average: X minutes." |
| 0:15–0:35 | Type one sentence, drop a dock screenshot; profile appears | "AI Scout works out what you do from one sentence." |
| 0:35–1:10 | Feed loads: mostly Skip, one Worth it. Open it. | "One launch changes a real step. Here is the setup for your tools." |
| 1:10–1:35 | Open a hyped launch: wrapper risk, evidence links, DIY prompt | "This one is trending. The evidence says wrapper risk, and here is the prompt that does the same job for free." |
| 1:35–1:50 | Click the second persona; verdicts change | "Same launches, different student, different answer." |
| 1:50–2:00 | Test results on screen | "With AI Scout: Y minutes. Z of N would use it weekly." |

- Fill N, X, Y, Z from the real test. If it shows no improvement, say what you learned; do not invent a number.
- Everything on screen is real model output (Section 3 rule).

**Fallbacks:** record each segment separately; record the first working run at 18:30 as a rough backup; for Sunday in person, try the deployed URL in demo mode, then the app running locally, then the video.

## 8. Risks the original plan missed

| # | Risk | Fix |
| --- | --- | --- |
| 1 | No proof of adoption, which is what the track judges | Two-half timed test, Section 1 |
| 2 | Flat feed: everything is Skip or the Worth it is weak | 7-day window, curated feed, change persona or feed (never the verdict) |
| 3 | Latency and serverless timeouts from 20 web-search hype checks | Precompute; two live calls per user |
| 4 | Unsupported "wrapper" claims about real products | URL on every evidence item, "unknown" when thin, "risk" wording |
| 5 | Open endpoint spending your API key once the URL is public | Spend limit, input length cap, `LLM_MODE=demo` after submission |
| 6 | Testers not lined up | B recruits and books slots in the first 15 minutes; baseline half runs in the afternoon; labelled self-test as last resort |

## 9. Next (say it, do not build it)

Weekly digest by email or Discord, feedback taps that refine the profile, re-checking launches after 2 and 4 weeks, fake-buzz detection.

## 10. Agent orchestration

Agents verify their own work. Humans look only at checkpoints or when `ESCALATIONS.md` has a new entry.

### Lanes

| Lane | Owner | Owns | Agent / model | Fallback | Starts |
| --- | --- | --- | --- | --- | --- |
| `data` | A | `scripts/`, `lib/sources/`, `data/` | Codex, strongest model on A's plan | Claude Sonnet | After checkpoint 1 |
| `api` | A | `app/api/`, `lib/llm.ts`, `lib/prompts/` | Claude Opus | Codex | After checkpoint 1 |
| `prompts` | A | `lib/prompts/` only | Claude Opus, A in the loop | Codex | After `api` merges |
| `ui-feed` | B | `app/page.tsx`, `app/feed/`, `components/feed/`, `components/onboarding/` | Codex, strongest model on B's plan | Claude Sonnet | After checkpoint 1 |
| `ui-hype` | B | `components/hype/`, `app/digest/` | Claude Sonnet | Codex | After first `ui-feed` merge |

- Reviewer: Claude Sonnet, or Codex if Claude is at its limit. Haiku: mechanical chores only (fixture edits, lint fixes).
- Fable: planning and the three checkpoint reviews only.
- Each person runs one Claude lane and one Codex lane, so one provider's limit never stops a person. Start the second lane about 20 minutes after the first. At most three lanes run until checkpoint 2.
- If a lane hits a limit: commit, write one line in `ESCALATIONS.md`, and restart the lane on its fallback with the same prompt.

**Frozen files (any diff touching these escalates):** `lib/schemas.ts`, `SPEC.md`, `AGENTS.md`, `CLAUDE.md`, `package.json`, the lockfile, `scripts/check.*`, `scripts/review.sh`, `scripts/shots.ts`, `app/globals.css` (design tokens), `components/ui/` (shadcn output), `.env*`. All dependencies in Section 4 are installed in hour 1.

### Worktrees

From the repo root, after the hour-1 commit is pushed:

```bash
git fetch origin
```

```bash
git worktree add ../scout-data -b lane/data origin/main
```

```bash
git worktree add ../scout-api -b lane/api origin/main
```

```bash
git worktree add ../scout-ui-feed -b lane/ui-feed origin/main
```

```bash
git worktree add ../scout-ui-hype -b lane/ui-hype origin/main
```

```bash
git worktree add ../scout-prompts -b lane/prompts origin/main
```

In each worktree, once:

```bash
npm install && cp ../ai-scout/.env.local .env.local
```

(Replace `ai-scout` with the repo folder name.)

Preview push, run by the lane agent whenever `npm run check` passes. Vercel builds a preview URL for the branch:

```bash
git push --force-with-lease -u origin HEAD
```

Merge line, run by the lane agent after the gate below passes:

```bash
git fetch origin && git rebase origin/main && npm run check && git push origin HEAD:main
```

The push to main is fast-forward only. If it is rejected, run the same line again. `--force-with-lease` is allowed on a lane's own branch and nowhere else; main is never force-pushed.

### Self-verification

`npm run check` runs, in order:
1. `tsc --noEmit`
2. `eslint .`
3. Schema validation of `data/launches.json`, `data/verdicts.*.json` and `fixtures/*.json` against `lib/schemas.ts`
4. Route tests with `LLM_MODE=mock`: call the `/api/profile` and `/api/verdicts` handlers for both personas and validate responses against the zod schemas; also assert the hype cap and that unknown `launchId`/`stepId` values are dropped

`npm run check:live` runs step 4 with `LLM_MODE=live`. Required for lanes `api` and `prompts` before review, and at every checkpoint.

`npm run shots` (UI lanes only) starts the app with `LLM_MODE=mock`, takes Playwright screenshots into `.shots/` (gitignored) and runs the axe contrast check. The shot list is in Section 11.

**Lane loop:** build → `npm run check` → fix. UI lanes add: `npm run shots` → open the PNGs → fix anything that breaks Section 11. Maximum 5 iterations, then escalate.

### Auto-merge gate

1. Checks pass → lane agent pushes the branch (preview URL) and runs `scripts/review.sh`, which starts a separate headless reviewer agent on `git diff origin/main...HEAD` with the reviewer prompt below. For UI lanes it also passes the `.shots/` images. It prints `PASS` or `FAIL` plus reasons.
2. `FAIL` → lane agent fixes once and re-runs check and review. Second `FAIL` → escalate.
3. `PASS`, lanes `data` and `api` → lane agent runs the merge line. No human.
4. `PASS`, lanes `ui-feed` and `ui-hype` → lane agent appends a "Ready for B" entry with the preview URL to `ESCALATIONS.md` and stops. B opens the preview and replies "merge" or lists fixes in that lane's terminal.

**Preview fallback:** if B cannot open Vercel preview URLs (login wall, blocked deploys, or a long build queue), B reviews UI lanes on localhost from that lane's worktree instead, and every entry in `ESCALATIONS.md` gives the local command in place of a preview URL. Each UI lane uses its own port so both can run at once: `ui-feed` on 3001, `ui-hype` on 3002. Decide which mode you are in during the first 15 minutes and tell the lane agents.

### Escalation

Escalate only when:
- the 5-iteration limit is hit
- the reviewer fails the diff twice
- the diff touches a frozen file
- anything in `lib/prompts/` changed, or verdict or hype output for the two personas changed

To escalate, append to `ESCALATIONS.md` and stop:

```md
## [lane] HH:MM — one-line summary
Blocked on: ...
Options: 1) ... 2) ...
Recommended: ...
Branch: lane/x @ <commit>
Preview: <Vercel preview URL for this branch>
   or, in fallback mode: cd ../scout-ui-feed && LLM_MODE=mock npm run dev -- -p 3001  →  http://localhost:3001
```

### Human checkpoints

End of the first block, about 15:00, and 18:30. Each is 5 minutes: click through the production URL (sentence → profile → feed → one hype panel → second persona), read `ESCALATIONS.md` and open the preview URL (or run the local command) of every open entry, run `npm run check:live`, have Fable review `git diff demo-ok-(N-1)..main`. At checkpoints 2 and 3 B also does the 10-minute design review in Section 11. Then tag:

```bash
git tag demo-ok-N && git push origin demo-ok-N
```

### Starter prompts

Put this block in `AGENTS.md` (and have `CLAUDE.md` point to it) so every lane inherits it:

```text
Read SPEC.md and lib/schemas.ts before writing code. They are the contract.
You own only the paths listed for your lane in SPEC.md section 10. Do not edit anything else.
Loop: implement -> npm run check -> fix. Stop after 5 failed iterations.
UI lanes also run npm run shots each iteration, open the PNGs in .shots/, and fix anything that breaks SPEC.md section 11.
When check passes, push your branch (preview push in section 10) and run scripts/review.sh.
On FAIL, fix once and retry. On a second FAIL, escalate.
On PASS: lanes data and api run the merge line from section 10. UI lanes write a "Ready for B" entry
with the preview URL (or, in fallback mode, the local dev command and port) in ESCALATIONS.md and wait for B to say "merge".
Escalate by appending to ESCALATIONS.md in the section 10 format, then stop. Do not ask in chat.
Never edit a frozen file, never add a dependency, never force-push main, never hand-edit verdict or hype output.
UI code uses only the tokens in app/globals.css and the components in components/ui/. No new colours, fonts or shadows.
Commit small and often with messages that say what changed.
```

Lane prompts:

```text
Lane: data. Build scripts/snapshot.ts and lib/sources/hn.ts per SPEC.md sections 3, 4 and 5.
Output data/launches.json that passes LaunchSchema, with about 20 launches from the last 7 days.
Evidence gathering and HypeScore structuring are two separate OpenAI calls.
Every evidence item must carry a URL returned by the search; fewer than 2 items means level "unknown".
Done when npm run snapshot writes a valid file and npm run check passes.
```

```text
Lane: api. Build lib/llm.ts, lib/prompts/, and the three routes in SPEC.md section 4.
Support LLM_MODE live, mock and demo. Apply the hype cap and the id filtering in code.
Done when npm run check and npm run check:live both pass for both personas.
```

```text
Lane: prompts. Improve lib/prompts/ only. For both personas, run check:live and write
the before and after verdict tables into ESCALATIONS.md. Every change here escalates;
wait for A to approve before merging. Never edit outputs directly.
```

```text
Lane: ui-feed. Build the onboarding page (text box, screenshot upload, two persona chips)
and the feed page (verdict cards, skipped counter) per SPEC.md sections 2 and 7.
Read data from fixtures/ through one data-access file so switching to the real routes is one change.
Follow SPEC.md section 11 and copy patterns from /styleguide. Build loading, empty and error states for both pages.
Done when both pages render from fixtures, npm run check passes, and the shots show no section 11 violation.
```

```text
Lane: ui-hype. Build the hype detail panel (level badge, one-line summary, evidence links,
DIY prompt with copy button, "Not enough evidence yet" for unknown) and the static digest mock.
Use fixtures only. Follow SPEC.md section 11 and copy patterns from /styleguide.
Done when the panel renders every HypeScore level, npm run check passes, and the shots show no section 11 violation.
```

Reviewer prompt (used by `scripts/review.sh`):

```text
You are reviewing a diff before it merges to main without a human. Read SPEC.md and lib/schemas.ts.
Reply FAIL if any of these is true, otherwise PASS:
- the diff edits a frozen file or a path outside the lane's ownership
- request or response shapes differ from SPEC.md section 4
- verdict, hype or evidence data was edited by hand rather than produced by a script
- a hype claim can be produced without a URL, or "high" can be assigned with fewer than 2 evidence items
- a secret, API key or .env content is in the diff
- the change adds scope SPEC.md lists as cut
- the UI violates SPEC.md section 11: anything on the avoid list, a colour, font, radius or shadow that is not
  a token, a screen missing its loading, empty or error state, placeholder copy, or (looking at the screenshots
  provided) horizontal scroll, overlapping or clipped content at either width
First line of your reply is exactly PASS or FAIL. Then at most 5 bullet points, each naming a file and line.
Do not suggest code style changes.
```

## 11. UI and design quality

The app has to look like a product someone designed, because the pitch is "you would adopt this".

### Direction

AI Scout is a calm reading tool, closer to an inbox than a dashboard. The feed is a single column of rows, not a grid of cards. Each row leads with the verdict, then the launch name, then one line of reason. Skips are quiet and compact; the one Worth it is the only thing on the page with colour and room. Neutral surfaces, thin borders, small precise type, and exactly one accent colour, which always means "worth your time".

| Reference | What we take |
| --- | --- |
| Linear | Dense list rows with a status mark at the left edge; a near-monochrome palette where colour only carries status; small type with a tight hierarchy |
| Vercel | Geist type; 1 px borders in place of shadows; high-contrast black and white surfaces; skeleton loading that matches the final layout |
| Raycast | The detail panel: compact, sectioned, with small labelled metadata and a copy action; crisp pill badges |

We borrow structure and restraint, not logos, illustrations or exact colours.

### Design system (set in the first block, then frozen in `app/globals.css`)

| Token | Value |
| --- | --- |
| Typeface | Geist Sans for everything. Geist Mono only for metadata (points, dates, counts). No display face. |
| Type scale | 12, 13, 14 (body), 16, 20, 28 px |
| Weights | 400 and 500 in body text; 600 for the page title and launch names only |
| Spacing | 4, 8, 12, 16, 24, 32, 48 px. Nothing off this scale. |
| Palette | Neutral grey scale from shadcn theme variables; one accent (green) used for Worth it and the primary button; two status colours (amber for Medium and High hype, red for errors) used only inside badges and alerts |
| Radius | 6 px for controls and badges, 10 px for panels and dialogs |
| Shadow | None on rows or panels (1 px border). One shadow token, for dialogs and tooltips only. |
| Themes | Light and dark through shadcn CSS variables and `next-themes`; default follows the system |
| Content width | Feed column max 720 px, left-aligned within a 1120 px page container |

`/styleguide` shows every token, every `components/ui/` component, the three verdict rows, the four hype badges and each required state. UI lanes copy from it.

### Avoid

- Purple or blue gradients, gradient text, glowing borders
- Glassmorphism and blurred translucent panels
- Emoji used as icons (use `lucide-react`, 16 px, one stroke width)
- A hero section with a slogan and a "Get started" button; the first screen is the input
- Everything centred; text is left-aligned
- Cards inside cards, and a shadow on every surface
- Filler text, lorem ipsum, "Welcome to AI Scout", feature grids
- Spacing or sizes off the scale
- Decorative motion: floating shapes, animated backgrounds, hover scale on cards

### Required states

| Screen | Loading | Empty | Error |
| --- | --- | --- | --- |
| Onboarding | Profile skeleton while extracting | The input with one example sentence as placeholder | "Could not read that. Try one sentence about what you do." with the input kept |
| Feed | Skeleton rows matching real row height | "No launches in this snapshot" with the snapshot date | "Verdicts failed to load" with a Retry button |
| Hype panel | Skeleton sections | **"Not enough evidence yet"** for `level: "unknown"`, with any evidence found | Panel closes with a toast |
| Digest mock | None (static) | None | None |

Skeletons, never spinners. Every error message says what happened and what to do next.

### Content

- Real launch names, real descriptions and real model output on every screen that is filmed or shown to testers.
- Fixtures use real launch names. Fixture verdict and hype text exists only for building; it never appears in the video or a test.
- No placeholder copy anywhere in the merged app.

### Motion

- Verdict rows settle in with a 150 ms fade and 4 px rise, staggered 30 ms, once per load.
- The hype panel slides in over 200 ms.
- Nothing else moves. All motion is disabled under `prefers-reduced-motion`.

### Accessibility

- Text and badge contrast passes WCAG AA in both themes (checked by axe in `npm run shots`).
- A visible focus ring on every interactive element, using the accent colour.
- Full keyboard path: type, submit, move through rows, open and close the hype panel with Enter and Escape.
- Verdicts are text plus colour, never colour alone.
- Alt text on the uploaded screenshot preview; `aria-label` on icon-only buttons.

### Layout

- **1440 px (video):** feed column with the hype panel opening at the right, so the row and its evidence are visible together.
- **390 px (phone):** single column; the hype panel becomes a full-screen dialog; tap targets at least 44 px; no horizontal scroll.

### Visual check

`npm run shots` captures, with mock data:

| Page | 1440×900 | 390×844 | Extra |
| --- | --- | --- | --- |
| Onboarding | Light, dark | Light | With extracted profile |
| Feed | Light, dark | Light | Loading, empty and error states (forced with a dev-only `?state=` parameter) |
| Feed with hype panel open | Light | Light | One High and one "Not enough evidence yet" |
| Digest mock | Light | Light | |
| Styleguide | Light, dark | | |

The UI lane agent opens these images each iteration and compares them with this section before requesting review.

### Design review by B (10 minutes, checkpoints 2 and 3)

1. Open production at 1440 px and on a phone. Anything from the avoid list?
2. Does the Worth it row stand out within one second, with Skips clearly quieter?
3. Trigger loading, empty and error on the feed. Do they look finished?
4. Tab through the whole flow with the keyboard.
5. Toggle dark mode. Anything unreadable?
6. Any text that is not real content?

Each "no" becomes one line in `ESCALATIONS.md` for the owning UI lane.
