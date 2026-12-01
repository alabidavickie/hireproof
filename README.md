# HireProof v2

**A custom job-application automation that maximises your honest chance of an interview — by showing work, not just describing it.**

> **No tool can guarantee an interview.** Anyone who promises that is selling you something. HireProof does not claim a guarantee anywhere — in the code, the UI, or this document. What it does is maximise the things you can control: a tailored, truthful resume, a cover letter mapped to the real job, honest answers to screening questions, and — the part no other tool in this space does — a **job-specific proof-of-work pack** with every application.

## Why proof beats text tailoring

JustHireMe, ai-job-search and JobHunt Spark all do the same thing well: scan a job description and tailor a resume and cover letter to it. That is now table stakes — every applicant can do it, so it no longer separates you.

HireProof's differentiator is **proof-of-work**. Every pack includes, alongside the resume and cover letter:

1. **A 2–3 hour demo to build**, matched to the JD's top 3 requirements, with a component/file outline. Nothing is claimed built until it is — the pack says so, and there are no placeholder links.
2. **A public-site audit checklist** for that company — performance, accessibility, UX, specific to the company's actual product surface (booking flow, learning tools, imaging…). For an undisclosed employer the pack says to skip the audit rather than inventing a website.
3. **A referral finder, first** — 1st/2nd-degree contacts, alumni and ex-colleagues at the company, plus a draft intro request. Referrals reach interview ~40% vs ~3% cold (Ashby) — the single largest lever in the data.
4. **A short hiring-manager outreach draft** (send only after the demo and audit exist) and a **Day-7 / Day-14 follow-up plan** (max 2 touches, then close).

A hiring manager can ignore a tailored resume. It is much harder to ignore a working demo of their own product's core flow plus a one-page audit of their site.

## What v2 does

- **Profile vault** (`profile/profile.json`) — one source of truth. Skills, experience, projects, salary, work authorisation, standard answers. Nothing is ever invented: a skill, metric or employer that is not in the vault is reported as a gap, never added to a resume. In the web app, a skill a visitor merely ticks is self-reported and unverified — it does not count as matched.
- **JD parser** — paste a job description (text/Markdown file), get role, company, location, seniority, required/preferred skills and keywords. **It refuses** empty/short JDs and JDs with no company/role (exit 1, no pack) — supply them with `--company/--role` (CLI) or the Company/Role fields (web) instead of letting the tool guess.
- **Tailor engine** — deterministic, no LLM, no API key. Reorders skills to JD order, picks best-matching bullets/projects, writes a summary that claims only matched skills.
- **Resume generator** — clean, ATS-safe, single-column HTML + Markdown + plain text per job. The resume ends at Projects: no internal gap footer anywhere. Print the HTML to PDF from a browser (File → Print → Save as PDF). v2 has **no PDF library** and does not fake a PDF.
- **Cover letter** — ~250 words, names the exact role/company, and only claims matched skills as strengths. With 0 required skills matched it says so honestly and advises not to apply; every pack carries one verdict (Do not apply / Apply with proof — not send-ready / Send-ready) in the cover letter, ATS report, proof pack and job.json.
- **Q&A bank** — 24 standard screening questions. Years of experience are computed from the start date; "Why this role" is generated per job. Every answer is tagged with its source and confidence; any answer containing TODO is `needs_review: true`.
- **Fit gate (replaces the old "ATS score" as the hero metric)** — hard-stop eligibility checks with reasons: work authorisation, location, salary band vs posted range, seniority/minimum years, posting freshness (day-7 warning, 30-day ghost signal), evidenced-skill coverage, title match, and a parse check. The numeric keyword/fit scores survive only as labelled internal estimates — no major ATS publishes a score. Band is Low / Medium / High, never a percentage chance of an interview.
- **Tracker + funnel dashboard** — one folder per application under `applications/<company>-<role>/`, plus `applications/index.json`, `applications.csv` and `applications/funnel.md`: your own applications by band/verdict, interviews per sent application, vs published benchmarks (cold ~3%, tailored ~5.8%, referred ~40%), and volume guidance (5–10 tailored applications/day, max 2–3 per company).

## What v2 does NOT do

- **No auto-submit, no auto-apply, no auto account creation, no CAPTCHA bypass.** The CLI writes a Drafted pack. You review it, build the demo, do the audit, and submit it yourself. The web app gates the ZIP download until contact + work authorisation are filled, and never blocks the preview.
- **No LLM.** The matching engine is deterministic keyword/evidence matching.
- **No invented experience.** If the profile is thin, the scores will be Low and the report will say so. Fill the profile; do not pad it.

## Quick start

```bash
cd workspace/goals/custom-job-application-automation-that-maximises-interviews
npm install
npm run build

# 1. Fill in your profile (start from the example)
cp profile/profile.example.json profile/profile.json
# Edit profile/profile.json: email, phone, GitHub, portfolio, salary,
# work authorisation / sponsorship (truthfully), and 2–3 real projects.

# 2. Run it on the sample job
npm run apply -- --job examples/sample-job.md

# 3. Check the pack
ls applications/meridian-labs-frontend-engineer/
# resume.md  resume.html  resume.txt  cover-letter.md
# qa-answers.md  qa-answers.json  ats-report.md  proof-pack.md  job.json

# 4. Verify (build + full flow twice + assertions)
npm test
```

To apply for a real job, save the job description as a text/Markdown file (e.g. `examples/acme-frontend.md`, with `Company:`, `Role:`, `Location:` lines at the top) and run:

```bash
npm run apply -- --job examples/acme-frontend.md
```

Then: fill every TODO in `qa-answers.md`, build the demo and do the audit in `proof-pack.md`, read the resume and cover letter once out loud, print `resume.html` to PDF if needed, and submit. Update `applications/index.json` status to `Applied` when you have actually submitted.

## Project layout

```
profile/                  profile.example.json (template) + profile.json (yours, private)
src/
  types.ts                shared types + the no-invention rule
  skills.ts               skill taxonomy the JD parser recognises
  jd.ts                   job-description parser
  tailor.ts               tailor engine + scorer (deterministic)
  generators.ts           resume (HTML/MD/txt) + cover letter
  qa.ts                   24-question screening Q&A bank
  proof.ts                proof-of-work pack generator
  tracker.ts              per-application folders + index.json / CSV log
  cli.ts                  CLI: apply + verify
examples/sample-job.md    fictional Frontend Engineer JD (Meridian Labs)
examples/adversarial/     headerless, perfect-match, senior-java and empty JDs
scripts/verify.mjs        end-to-end verification (64 checks: sample, real jobs, adversarial JDs)
applications/             generated packs + tracker log + funnel dashboard (created on first run)
VERIFICATION.md           what was verified in v1, what is still manual
VERIFICATION-v2.md        what was fixed per audit defect, test results, browser check
AUDIT-2026-12-01.md       independent audit of v1 (14 defects) that v2 fixes
```

## Extending it (notes for a frontend developer)

- **Add a skill:** add it to `SKILL_TAXONOMY` in `src/skills.ts` and to your profile. The parser only recognises listed skills.
- **Add a question:** add a row in `buildQaBank()` in `src/qa.ts`, sourced from a profile field.
- **Add a demo template:** add an entry to `DEMO_TEMPLATES` in `src/proof.ts`, keyed by the JD requirement.
- **Add an LLM later:** keep the grounding rule — the LLM may reword vault facts, never add new ones. Put the call behind `tailor()` / `generators.ts` and keep the deterministic scorer as the check.
- **Add auto-fill (future, not built):** Playwright, one adapter per ATS (Greenhouse, Lever, Ashby, Workday), dry-run first, review-before-submit, never auto-submit on LinkedIn/Indeed.

## Honest note

HireProof maximises interview chances by making each application demonstrably better than a text-only one. It cannot control how many applicants there are, whether the role is already filled, whether the employer sponsors visas, or whether a human ever reads the application. A High band means "worth the proof pack and the outreach" — nothing more.
