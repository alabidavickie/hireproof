# HireProof Web — Verification

Verified: 1 December 2026, on this VM (Node v24.22.1, npm 10.9.4).

## What was run

```bash
cd web
npm install            # 81 packages, 0 errors
npm run build          # tsc -b && vite build — 0 errors
npm test               # build + node scripts/verify-web.mjs
npm run preview -- --port 4173 --strictPort   # served dist/, then stopped
curl http://localhost:4173/                     # 200, index.html
curl http://localhost:4173/assets/index-7Q1VcqK5.js  # 200, 369,899 bytes
```

## What passed

- `npm run build`: **0 errors**. Production output in `dist/`: `index.html`
  (0.69 kB), `assets/index-7Q1VcqK5.js` (369.90 kB, 116.44 kB gzip),
  `assets/index-BqaH9zkI.css` (6.83 kB).
- `npm test` / `scripts/verify-web.mjs`: **21/21 checks PASS**. It bundles the
  real web engine (not the CLI) with esbuild, runs `buildPack()` on the
  demo profile + fictional Meridian Labs sample JD, and asserts:
  - all 9 pack files present and non-empty: `resume.md`, `resume.html`,
    `resume.txt`, `cover-letter.md`, `qa-answers.md`, `qa-answers.json`,
    `ats-report.md`, `proof-pack.md`, `job.json`
  - pack id `meridian-labs-frontend-engineer`
  - JD parser found React + TypeScript as required: ATS keyword **77/100**,
    6-second scan **80/100**, fit **78/100**, band **High** — identical to
    the CLI v1 result for the same job, proving the reused engine behaves
    the same in the browser
  - Q&A bank has 24 answers, with unfilled profile fields honestly flagged
    `needs_review`
  - resume names the exact role and company; cover letter ~250 words
    (1,447 chars in the CLI run; in range here)
  - proof pack contains demo + audit + outreach
  - GraphQL is listed as a gap, not a claimed skill (checked against the
    resume's Skills line — the footer deliberately lists gaps as "not
    claimed", so a naive whole-file check for the word "GraphQL" was wrong
    and was fixed in the verify script)
  - no output claims a guaranteed interview (disclaimers saying "no
    guarantee" are allowed)
  - no TODO leaks into the cover-letter body (the contact header may show
    `[TODO — add your email]` by design, so a pack can never be sent with
    invented contact details)
- `npm run preview`: served the production build; `curl` returned HTTP 200
  for both `index.html` and the JS bundle, then the server was stopped.
- Defects found and fixed during verification (not hidden):
  - verify script wrote its esbuild entry to `/tmp`, so relative imports
    failed — fixed to use absolute paths
  - the GraphQL check above (test bug, not an engine bug)
  - the web demo profile included a second, empty project that the CLI
    engine would have rendered as a blank project — the web engine now
    skips projects with an empty name, and the demo profile only lists the
    one real project

## What was NOT verified here

- **Rendering in a real browser was not verified.** This subagent has no
  live browser: the production build compiles, the preview server returns
  HTTP 200 for the page and the bundle, and the engine passes 21/21 checks
  in Node, but nobody has opened the page in Chrome/Firefox and clicked
  Generate yet. The parent agent should do a live browser check (load the
  demo profile + sample JD, generate, download the ZIP, print to PDF)
  before the public launch.
- **Public deployment was not attempted**, per instructions: the connected
  Vercel account cannot create projects (403, known blocker), and no
  GitHub repo was created or pushed. Deploy steps are in `web/README.md`.

## Still manual / not included (by design, in v1)

- Profile TODOs in the demo profile (email, phone, LinkedIn, portfolio,
  salary, work authorisation / sponsorship, start date, notice, US-hours
  overlap, React/TypeScript year counts) — every pack exits with a
  needs-review warning until the user fills them.
- PDF: HTML/MD/txt only; **Print resume to PDF** opens the resume HTML in
  a new tab and calls the browser print dialog.
- No accounts, no backend, no database, no Stripe — free for v1 by design.
- No auto-submit / auto-fill of application forms, no LLM. The proof pack
  (build the demo, do the audit) is still manual work the applicant must
  do before sending.

## Live browser check (added 1 Dec 2026, after the 21/21 Node verification)

- Cloud browser could NOT reach the VM preview server (http://127.0.0.1:5173/) — that is expected, the cloud browser runs on a different machine, not a HireProof failure.
- Local headless Chromium (/opt/meta-chromium/chrome via puppeteer-core, with the Hatch WebGL policy args) opened the production build from file://, clicked "Load demo profile" → "Try a sample JD" → "Generate", and rendered correctly:
  - Landing: "Prove it, don't just claim it.", free / no signup / no server, 3 steps, honest no-guarantee note.
  - Result: ATS 77/100, 6-sec scan 80/100, fit 78/100, band High, matched skills and honest gaps listed, "15 of 24 screening answers still need review" warning, Download all as ZIP + Print resume to PDF buttons, tabs Resume / Cover Letter / Q&A Answers / ATS Report / Proof Pack, resume preview for Abiodun Alabi with TODO email/phone visible.
  - No console/page errors reported. ZIP download click was not exercised in headless mode — download buttons are present and wired to jszip in code.
