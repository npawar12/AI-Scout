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

// ---------------------------------------------------------------------------
// Additions below encode the SPEC.md section 4 API table. No new fields.
// ---------------------------------------------------------------------------

export type Profile = z.infer<typeof ProfileSchema>;
export type Evidence = z.infer<typeof EvidenceSchema>;
export type HypeScore = z.infer<typeof HypeScoreSchema>;
export type Launch = z.infer<typeof LaunchSchema>;
export type Verdict = z.infer<typeof VerdictSchema>;

// POST /api/profile
export const ProfileRequestSchema = z.object({
  text: z.string().nullable(),
  imageBase64: z.string().nullable(),
});

// GET /api/launches
export const LaunchesResponseSchema = z.object({
  snapshotAt: z.string(),
  launches: z.array(LaunchSchema),
});

// POST /api/verdicts
export const VerdictsRequestSchema = z.object({
  profile: ProfileSchema,
  personaId: z.string().nullable(),
});

export const VerdictsResponseSchema = z.object({
  verdicts: z.array(VerdictSchema),
});

// Every non-200 response
export const ErrorResponseSchema = z.object({
  error: z.string(),
});

export type ProfileRequest = z.infer<typeof ProfileRequestSchema>;
export type LaunchesResponse = z.infer<typeof LaunchesResponseSchema>;
export type VerdictsRequest = z.infer<typeof VerdictsRequestSchema>;
export type VerdictsResponse = z.infer<typeof VerdictsResponseSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
