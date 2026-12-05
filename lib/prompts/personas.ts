// Preset personas behind the two one-click chips on the onboarding page.
// Owned by the prompts lane (SPEC.md section 3: if verdicts are not convincing,
// change the persona text or the feed and re-run; never edit the output).
// The ids match fixtures/profile.<id>.json, fixtures/verdicts.<id>.json and
// data/verdicts.<id>.json. Do not rename ids without updating those files.

export type Persona = {
  id: string;
  label: string; // chip text
  text: string; // sent as ProfileRequest.text when the chip is clicked
};

export const PERSONAS: Persona[] = [
  {
    id: "compe-junior",
    label: "CompE junior",
    text:
      "I'm a CompE junior at UMD. I write C and Verilog for labs in VS Code with Copilot, " +
      "turn Panopto lecture recordings into study notes in Notion, write lab reports in Overleaf, " +
      "and study for exams from past papers with ChatGPT. Rewatching hour-long lectures to find " +
      "one derivation eats my week, and campus Wi-Fi keeps dropping in lecture halls.",
  },
  {
    id: "cs-senior",
    label: "CS senior, job-hunting",
    text:
      "I'm a CS senior at UMD looking for a new-grad job. I practise LeetCode with ChatGPT, " +
      "tailor my resume and cover letter in Google Docs for every application, track applications " +
      "and follow-ups in Notion, and build portfolio side projects in Cursor. I rewrite the same " +
      "cover letter over and over and lose track of which companies replied.",
  },
];

export function getPersona(id: string | null): Persona | null {
  return PERSONAS.find((p) => p.id === id) ?? null;
}
