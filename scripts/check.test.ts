// Steps 3 and 4 of npm run check (SPEC.md section 10). Frozen with scripts/check.*.
//
// Contract for the api lane (mock mode):
//   - GET  /api/launches returns fixtures/launches.json.
//   - POST /api/profile with a persona's exact text (lib/prompts/personas.ts)
//     returns fixtures/profile.<id>.json.
//   - POST /api/verdicts with { profile, personaId } treats
//     fixtures/model-verdicts.<personaId>.json as the raw model output, runs the
//     same post-processing as live mode (drop unknown launchId/stepId, cap high
//     hype at maybe with setupSteps null), and must return exactly
//     fixtures/verdicts.<personaId>.json.
//   - Handlers take a standard Request: export async function POST(req: Request).
//   - Bad input returns a non-200 status with { error: string }.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  ErrorResponseSchema,
  LaunchesResponseSchema,
  ProfileSchema,
  VerdictsResponseSchema,
  type Launch,
  type Profile,
  type Verdict,
} from "@/lib/schemas";
import { PERSONAS } from "@/lib/prompts/personas";

const ROOT = process.cwd();
const MODE = process.env.LLM_MODE ?? "mock";
const LIVE = MODE === "live";

const abs = (rel: string) => path.join(ROOT, rel);
const exists = (rel: string) => fs.existsSync(abs(rel));
const readJson = (rel: string): unknown => JSON.parse(fs.readFileSync(abs(rel), "utf8"));

// ---------------------------------------------------------------- rules

function hypeProblems(launches: Launch[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const l of launches) {
    if (seen.has(l.id)) problems.push(`${l.id}: duplicate launch id`);
    seen.add(l.id);
    const h = l.hype;
    h.evidence.forEach((e, i) => {
      if (!/^https?:\/\/\S+$/.test(e.url)) problems.push(`${l.id}: evidence[${i}] has no valid URL`);
    });
    if (h.evidence.length < 2 && h.level !== "unknown") {
      problems.push(`${l.id}: ${h.evidence.length} evidence item(s) but level "${h.level}" (must be "unknown")`);
    }
    if (h.flags.includes("wrapper_risk") && !h.diyPrompt) {
      problems.push(`${l.id}: wrapper_risk flagged without a diyPrompt`);
    }
  }
  return problems;
}

function verdictProblems(verdicts: Verdict[], launches: Launch[], profile: Profile | null): string[] {
  const problems: string[] = [];
  const byId = new Map(launches.map((l) => [l.id, l]));
  const steps = profile ? new Set(profile.steps.map((s) => s.id)) : null;
  const seen = new Set<string>();
  for (const v of verdicts) {
    const l = byId.get(v.launchId);
    if (!l) problems.push(`${v.launchId}: launchId not in the snapshot`);
    if (seen.has(v.launchId)) problems.push(`${v.launchId}: more than one verdict`);
    seen.add(v.launchId);
    if (steps && v.stepId !== null && !steps.has(v.stepId)) {
      problems.push(`${v.launchId}: stepId "${v.stepId}" not in the profile`);
    }
    if (l?.hype.level === "high" && v.verdict === "worth_it") {
      problems.push(`${v.launchId}: high hype but worth_it (cap not applied)`);
    }
    if (v.verdict !== "worth_it" && v.setupSteps !== null) {
      problems.push(`${v.launchId}: setupSteps on a ${v.verdict} verdict`);
    }
  }
  return problems;
}

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown, label: string): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new Error(`${label} fails its schema:\n${r.error.message}`);
  return r.data;
}

function schemaForFixture(name: string): z.ZodTypeAny | null {
  if (name === "launches.json") return LaunchesResponseSchema;
  if (/^profile\.[a-z0-9-]+\.json$/.test(name)) return ProfileSchema;
  if (/^(model-)?verdicts\.[a-z0-9-]+\.json$/.test(name)) return VerdictsResponseSchema;
  return null;
}

// ---------------------------------------------------------------- step 3

describe("step 3 schemas", () => {
  const fixtureFiles = fs.readdirSync(abs("fixtures")).filter((f) => f.endsWith(".json"));

  it.each(fixtureFiles)("fixtures/%s matches its schema", (name) => {
    const schema = schemaForFixture(name);
    expect(schema, `no schema registered for fixtures/${name}`).not.toBeNull();
    parse(schema!, readJson(`fixtures/${name}`), `fixtures/${name}`);
  });

  it("fixture launches follow the hype rules", () => {
    const { launches } = parse(LaunchesResponseSchema, readJson("fixtures/launches.json"), "fixtures/launches.json");
    expect(hypeProblems(launches)).toEqual([]);
  });

  it("every persona has a profile, verdicts and model-verdicts fixture", () => {
    const ids = PERSONAS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const missing = ids.flatMap((id) =>
      [`fixtures/profile.${id}.json`, `fixtures/verdicts.${id}.json`, `fixtures/model-verdicts.${id}.json`].filter(
        (f) => !exists(f),
      ),
    );
    expect(missing).toEqual([]);
  });

  it.each(PERSONAS.map((p) => p.id))("fixtures/verdicts.%s.json follows the verdict rules", (id) => {
    const { launches } = parse(LaunchesResponseSchema, readJson("fixtures/launches.json"), "fixtures/launches.json");
    const profile = parse(ProfileSchema, readJson(`fixtures/profile.${id}.json`), id);
    const { verdicts } = parse(VerdictsResponseSchema, readJson(`fixtures/verdicts.${id}.json`), id);
    expect(verdictProblems(verdicts, launches, profile)).toEqual([]);
  });

  const hasDataLaunches = exists("data/launches.json");
  it.skipIf(!hasDataLaunches)("data/launches.json matches its schema and the hype rules", () => {
    const { launches } = parse(LaunchesResponseSchema, readJson("data/launches.json"), "data/launches.json");
    expect(hypeProblems(launches)).toEqual([]);
  });

  const dataVerdicts = exists("data")
    ? fs.readdirSync(abs("data")).filter((f) => /^verdicts\.[a-z0-9-]+\.json$/.test(f))
    : [];
  it.skipIf(dataVerdicts.length === 0).each(dataVerdicts)("data/%s matches its schema and the verdict rules", (name) => {
    expect(hasDataLaunches, `data/${name} exists but data/launches.json does not`).toBe(true);
    const { launches } = parse(LaunchesResponseSchema, readJson("data/launches.json"), "data/launches.json");
    const { verdicts } = parse(VerdictsResponseSchema, readJson(`data/${name}`), `data/${name}`);
    expect(verdictProblems(verdicts, launches, null)).toEqual([]);
  });
});

// ---------------------------------------------------------------- step 4

const ROUTES = {
  profile: "app/api/profile/route.ts",
  launches: "app/api/launches/route.ts",
  verdicts: "app/api/verdicts/route.ts",
} as const;

type Handler = (req: Request) => Response | Promise<Response>;

async function loadRoute(rel: string): Promise<Record<string, unknown>> {
  return (await import(/* @vite-ignore */ pathToFileURL(abs(rel)).href)) as Record<string, unknown>;
}

async function handler(rel: string, method: "GET" | "POST"): Promise<Handler> {
  const fn = (await loadRoute(rel))[method];
  if (typeof fn !== "function") throw new Error(`${rel} does not export ${method}`);
  return fn as Handler;
}

const post = (url: string, body: unknown) =>
  new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

async function expectError(res: Response) {
  expect(res.status, "bad input must not return 200").not.toBe(200);
  parse(ErrorResponseSchema, await res.json(), "error body");
}

const LIVE_TIMEOUT = 180_000;

describe(`step 4 routes (LLM_MODE=${MODE})`, () => {
  describe.skipIf(!exists(ROUTES.launches))("GET /api/launches", () => {
    it("returns the snapshot", async () => {
      const res = await (await handler(ROUTES.launches, "GET"))(new Request("http://localhost/api/launches"));
      expect(res.status).toBe(200);
      const body = parse(LaunchesResponseSchema, await res.json(), "GET /api/launches");
      expect(hypeProblems(body.launches)).toEqual([]);
      if (!LIVE) expect(body).toEqual(readJson("fixtures/launches.json"));
    });
  });

  describe.skipIf(!exists(ROUTES.profile))("POST /api/profile", () => {
    it("sets maxDuration = 60", async () => {
      expect((await loadRoute(ROUTES.profile)).maxDuration).toBe(60);
    });

    it.each(PERSONAS.map((p) => [p.id, p.text]))(
      "persona %s text returns a valid profile",
      async (id, text) => {
        const res = await (await handler(ROUTES.profile, "POST"))(post("/api/profile", { text, imageBase64: null }));
        expect(res.status).toBe(200);
        const body = parse(ProfileSchema, await res.json(), `profile for ${id}`);
        expect(body.steps.length).toBeGreaterThan(0);
        if (!LIVE) expect(body).toEqual(readJson(`fixtures/profile.${id}.json`));
      },
      LIVE ? LIVE_TIMEOUT : undefined,
    );

    it("rejects a request with neither text nor image", async () => {
      await expectError(await (await handler(ROUTES.profile, "POST"))(post("/api/profile", { text: null, imageBase64: null })));
    });

    it("rejects malformed JSON", async () => {
      await expectError(await (await handler(ROUTES.profile, "POST"))(post("/api/profile", "{")));
    });
  });

  describe.skipIf(!exists(ROUTES.verdicts))("POST /api/verdicts", () => {
    it("sets maxDuration = 60", async () => {
      expect((await loadRoute(ROUTES.verdicts)).maxDuration).toBe(60);
    });

    it.each(PERSONAS.map((p) => p.id))(
      "persona %s: valid verdicts, ids filtered, hype cap applied",
      async (id) => {
        const profile = parse(ProfileSchema, readJson(`fixtures/profile.${id}.json`), id);
        const res = await (await handler(ROUTES.verdicts, "POST"))(post("/api/verdicts", { profile, personaId: id }));
        expect(res.status).toBe(200);
        const { verdicts } = parse(VerdictsResponseSchema, await res.json(), `verdicts for ${id}`);

        const launchesFile = LIVE ? "data/launches.json" : "fixtures/launches.json";
        const { launches } = parse(LaunchesResponseSchema, readJson(launchesFile), launchesFile);
        expect(verdictProblems(verdicts, launches, profile)).toEqual([]);

        if (LIVE) {
          console.log(`\n${id}:\n` + verdicts.map((v) => `  ${v.verdict.padEnd(8)} ${v.launchId.padEnd(14)} ${v.stepId ?? "-"}  ${v.reason}`).join("\n"));
        } else {
          // The model-verdicts fixture contains an unknown launchId, an unknown
          // stepId and a worth_it on a high-hype launch; post-processing must
          // turn it into exactly the clean fixture.
          expect(verdicts).toEqual(parse(VerdictsResponseSchema, readJson(`fixtures/verdicts.${id}.json`), id).verdicts);
        }
      },
      LIVE ? LIVE_TIMEOUT : undefined,
    );

    it("rejects a request without a profile", async () => {
      await expectError(await (await handler(ROUTES.verdicts, "POST"))(post("/api/verdicts", { personaId: null })));
    });

    it("rejects malformed JSON", async () => {
      await expectError(await (await handler(ROUTES.verdicts, "POST"))(post("/api/verdicts", "{")));
    });
  });

  it("reports which routes exist", () => {
    const missing = Object.values(ROUTES).filter((r) => !exists(r));
    if (missing.length) console.warn(`Route tests skipped until these exist (lane api): ${missing.join(", ")}`);
    expect(true).toBe(true);
  });
});
