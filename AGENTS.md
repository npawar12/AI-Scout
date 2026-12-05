# AGENTS.md

Instructions for every agent working in this repo, in any lane.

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
When the frontend-design skill and SPEC.md Section 11 disagree, SPEC.md wins. Use the skill for craft (hierarchy, spacing, polish, states), not to change the design direction, tokens, or palette.
