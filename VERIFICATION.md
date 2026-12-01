# HireProof v1 — Verification

Verified: 1 December 2026, on this VM (Node v24.22.1, npm 10.9.4).
Sample job: `examples/sample-job.md` — fictional Frontend Engineer at Meridian Labs (remote US). Meridian Labs is not a real employer; the file says so at the top.

## What was run

```bash
npm install          # typescript + @types/node (dev only, 0 runtime dependencies)
npm run build        # tsc -p tsconfig.json — 0 errors
npm run apply -- --job examples/sample-job.md
npm test             # build + scripts/verify.mjs: full flow run TWICE + 22 assertions
node dist/cli.js verify --out applications   # standalone output check
```

`npm run apply` exits with code **2, by design**, when the pack has
`needs_review` answers — the pack is written, but it is not ready to send
until the profile TODOs are filled. `npm test` treats exit 2 as expected.

## What passed

- `npm run build` / typecheck: **0 errors** (after adding `@types/node`, which the first build showed was missing — fixed, rebuilt, clean).
- `npm test`: **22/22 checks PASS**, on a clean tree (`rm -rf applications dist` first), flow run twice:
  - All 9 output files exist and are non-empty in `applications/meridian-labs-frontend-engineer/`: `resume.md`, `resume.html`, `resume.txt`, `cover-letter.md`, `qa-answers.md`, `qa-answers.json`, `ats-report.md`, `proof-pack.md`, `job.json`.
  - JD parser found React + TypeScript as required, GraphQL as preferred (not required).
  - Scores computed: ATS keyword 77/100 (10/13 required skills verified), 6-second scan 80/100, fit 78/100, **band High** — a band, never a percentage chance of an interview.
  - Cover letter 1,450 characters (~250 words), names the exact role and company.
  - Q&A bank: 24 answers, 16 honestly flagged `needs_review`.
  - Proof pack contains demo + public-site audit + outreach draft.
  - Tracker: exactly 1 entry in `applications/index.json` after 2 runs (re-runs update, never duplicate); `applications.csv` written.
  - `node dist/cli.js verify`: **VERIFY OK**, exit 0.
- No invented content found in the sample outputs: email/phone/salary/GitHub/portfolio are visible `[TODO — …]` placeholders; React/TypeScript year counts are TODO answers, not numbers; the only project named is the real client church website from the profile; no company, skill or metric appears that is not in the profile or the JD. Gaps (GraphQL, Playwright, Vitest, Figma, …) are listed in the ATS report and proof pack, **not** claimed on the resume.
- No output claims a guaranteed interview. The word "guarantee" appears only in disclaimers ("not a guarantee", "No interview is guaranteed", "NOT a promise of an interview"). The verify script and the CLI check for positive guarantee claims only.
- Defects found and fixed during verification (not hidden): duplicated skills in the resume skills line (a skill named under two JD headings), a TODO bullet leaking into the cover letter, noisy gap lists (WCAG vs Accessibility, Testing vs E2E Testing), numeric tokens in JD keywords, and the verify script treating the expected exit code 2 as a crash. All fixed; final run is the clean 22/22 above.

## Still manual / placeholder (not done in v1, by design)

- **Profile fields:** email, phone, GitHub, LinkedIn, portfolio, salary expectation, work authorisation / sponsorship, start date, notice period, US-hours overlap, relocation, React/TypeScript year counts, 2–3 real projects with links, and more experience bullets. Until these are filled, every pack exits 2 and lists 16 needs-review answers. Fill them in `profile/profile.json` — never in a generated file.
- **PDF:** v1 delivers HTML + Markdown + plain text. Print `resume.html` to PDF from a browser. No PDF library is included and no PDF is faked.
- **LLM plug-in:** matching is deterministic keyword/evidence matching. The plug-in point is `tailor()` in `src/tailor.ts` and the text in `src/generators.ts`; the grounding rule (vault + JD facts only) must stay.
- **Auto-fill / auto-submit (v2):** not built. Playwright adapters for Greenhouse / Lever / Ashby / Workday, dry-run first, review-before-submit. Auto-submit on LinkedIn/Indeed is deliberately out of scope.
- **The proof pack is a plan, not the proof itself:** the demo must still be built (2–3 hours) and the site audit actually done (30–45 minutes) before the application is sent. That is the work that makes HireProof different — it cannot be automated away.
