# HireProof Web — the public, live version of HireProof

**Prove it, don't just claim it.** Free, no signup, no server. Paste a job
description, get a full application pack: a tailored resume, a cover letter,
answers to 24 screening questions, an ATS report, and a proof-of-work pack
(demo plan + site audit + outreach draft).

> Honest note: no tool can guarantee an interview — employers decide.
> HireProof shows a Low / Medium / High interview-likelihood *band* with
> reasons, never a percentage promise.

## Privacy

There is no account, no database, and no upload. Your profile is stored in
your browser's `localStorage` on your own device, and the generator runs
entirely in the page. Export your profile JSON to back it up; Clear removes
it. Closing the tab leaves your profile on that device — and nowhere else.

## Run locally

```bash
cd web
npm install
npm run dev      # http://localhost:5173
npm run build    # production build into dist/
npm run preview  # serve the production build locally
npm test         # build + engine verification (22 checks, no browser needed)
```

## How the engine was reused

The generator is the HireProof v1 CLI engine, copied from `../src/` into
`src/engine/` and adapted for the browser — not rewritten:

| File | Change for the web |
| --- | --- |
| `types.ts`, `skills.ts` | Copied unchanged |
| `tailor.ts` | Copied; the summary now uses the profile's own title / location / first role instead of hardcoded "Frontend Developer based in Lagos… since October 2024". Also skips projects with an empty name. Scoring is identical. |
| `generators.ts` | Copied; the cover letter now uses the profile's title / location / timezone instead of hardcoded Lagos wording. TODO-sentence stripping kept. |
| `qa.ts` | Copied; the remote-work, years-of-experience and employment answers now use the profile instead of hardcoded Lagos / October 2024 wording. |
| `proof.ts` | Copied; the outreach draft now uses the profile's name / title / location. |
| `jd.ts` | Browser version: `parseJobDescriptionText(raw)` instead of `parseJobDescription(filePath)` (no `fs` in a browser), plus `withOverrides()` for the Company / Role / Location fields. Parsing logic is identical. |
| `pack.ts` (new) | Reproduces the CLI's ATS report + Q&A markdown so a web pack and a CLI pack for the same profile + JD are the same documents. |

The CLI in `..` is untouched.

## What is NOT included

- No accounts, no backend, no database, no Stripe — free for v1 by design.
- No auto-submit and no auto-fill of application forms (a future v2, with
  Playwright, dry-run first, review before submit).
- No LLM — matching is deterministic, from your profile and the job
  description only. A skill you do not have is reported as a gap, never
  added to your resume.
- No PDF library — use **Print resume to PDF** (opens the resume HTML and
  calls the browser print dialog, Save as PDF).

## Deploy

The site is a static Vite build (`dist/`). No server, no environment
variables, no build-time secrets.

### Vercel (recommended)

> The connected Vercel account cannot create projects (403 — known blocker).
> The user must do this once in the Vercel dashboard; the assistant cannot
> do it from here.

1. Push this folder to a GitHub repo (e.g. `hireproof-web`).
2. In the Vercel dashboard: **Add New → Project → Import** that repo.
3. Framework preset: **Vite**. Build command: `npm run build`. Output
   directory: `dist`. Root directory: `web` if the repo contains the whole
   HireProof project, or the repo root if the repo is only this folder.
4. Deploy. Every push to `main` redeploys automatically.

### Alternatives (same static output)

- **Netlify:** drag-and-drop the `dist/` folder, or connect the repo with
  build `npm run build`, publish directory `dist`.
- **GitHub Pages:** `npm run build`, then publish `dist/` (e.g. with the
  `gh-pages` package or a GitHub Actions workflow).

## Project layout

```
web/
  index.html            entry page
  vite.config.ts        Vite + React
  src/
    main.tsx            React entry
    App.tsx             landing + profile form + JD input + results
    styles.css          plain CSS, mobile-responsive
    engine/             HireProof v1 engine, adapted for the browser
    lib/
      profile.ts        localStorage profile, demo profile (public-safe)
      pack.ts           builds the 9-file pack in-browser
      sample.ts         fictional Meridian Labs sample JD
      download.ts       file / ZIP (jszip) / print-to-PDF helpers
  scripts/verify-web.mjs  engine verification, run by npm test
```
