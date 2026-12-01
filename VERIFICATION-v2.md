# HireProof v2 — Verification (2026-12-01)

Rebuild of HireProof v1 after the independent audit (`AUDIT-2026-12-01.md`,
14 defects) and the research report
(`workspace/research_notes/why-job-tools-fail-interviews-20261201-1040/report.md`,
12 ranked fixes). This file is the proof, not the claim: every number below
was produced by running the commands listed.

## What was fixed — per audit defect

| Defect | Fix | Proof |
|---|---|---|
| D1 — cover letter claimed the JD's top 3 as strengths (Vue, AWS, PostgreSQL) | Cover letter names only matched skills. All 3 matched → the sentence is allowed; 1–2 matched → names only those; 0 matched → says so honestly and advises not to apply. "and the code behind it" removed. | CLI verify: sample claims React/TypeScript/Next.js (all matched); YouHired + senior-java never claim Vue/AWS/PostgreSQL; YouHired letter says "I would not send this application as-is". |
| D2 — resume printed its own gap list | Internal footer removed from resume.md, resume.html and resume.txt. Gaps live in ats-report.md only. | CLI verify (3 checks) + web verify: no "Gaps (not claimed…)" in any resume output; no gap skill named on the resume. |
| D3 — headerless/empty JD produced a "High" pack for a company called "Frontend Developer" | Parser refuses empty/short JDs and JDs with no company/role (exit 1, no pack). Company/Role can be supplied: CLI `--company/--role`, web required Company/Role fields. Heading "# Role — Company" is now split correctly. | CLI verify: headerless refused exit 1, no folder written; works with overrides; empty refused exit 1. Web verify: same, via buildPack throwing. Browser: clearing Company shows "Company and Role are required". |
| D4 — 100% TODO work-authorisation answer labelled "verified" | needs_review is true if TODO appears ANYWHERE in the answer; empty auth fields are rendered as TODO (the web demo profile had empty strings, not TODO text — that variant was caught by the web suite). | CLI + web verify: auth answer is needs_review, never verified; every answer containing TODO is needs_review. |
| D5 — proof pack lied ("I built two things", placeholder links, identical audit, "demo of Agile") | Outreach is conditional ("I plan to build…", no placeholder links). Audit checklist is job/company-specific (domain surfaces from the JD). Non-demoable requirements (Agile, mentoring…) get no demo. Undisclosed employer → "Skip the audit… do not invent one". | CLI verify: Meridian audit mentions the patient booking flow; TalentHop mentions learning tools; YouHired skips the audit; no "I built two things", no "[live link]", no "demo of Agile" in any pack. |
| D6 — scan score was a constant 80; band was ATS relabelled | Proprietary "ATS score" is gone as the hero metric. Hero is now the fit gate (see below). Scan score is computed from real resume structure (summary length, skills line + JD-matched skills, bullets, projects with links, contact completeness) — 75/65/70 across the test jobs. The numeric fit survives only as a labelled internal estimate. | Sample 75, TalentHop 65, YouHired 70, perfect-match 75, senior-java 65. |
| D7 — pack contradicted itself ("Do not apply" + "Medium / covers requirements") | One verdict, one reason, everywhere: ATS report, cover-letter note, proof pack, job.json, tracker. The old "0/100 means not scorable" line is gone; a no-skill JD reports coverage "not scorable". | CLI verify: same verdict string asserted across ats-report.md, proof-pack.md and job.json; TalentHop report has no contradictory line. |
| D8 — WCAG listed as a gap despite Accessibility matched | Two-pass classification against the FULL matched set, plus alias groups collapsed in the parser (ASP.NET/ASP.NET Core/.NET → one requirement). | Senior-java gaps no longer triple-count .NET; Meridian no longer lists WCAG as a gap. |
| D9 — 62-skill frontend-only taxonomy | Taxonomy expanded to ~100 skills: Java, Spring, Spring Boot, SQL, SQL Server, .NET, ASP.NET (Core), C#, Go, Rust, Ruby, PHP, Kotlin, Swift, Kubernetes, Terraform, Microservices, Kafka, HTTP, Azure, GCP, xUnit, NUnit + aliases (Node, Postgres, K8s…). Agile/Scrum removed (methodologies, not skills). | Senior-java gaps list Java, Spring, Microservices, Kafka, SQL, PostgreSQL, MySQL, Kubernetes, Terraform, Docker, CI/CD, Go, Rust, AWS (14 gaps, was 4 recognised). |
| D10 — resume too thin (1 bullet, 1 project, no metrics) | NOT a code fix — still true, and now stated plainly: the parse check flags "Only one experience bullet" and the verdict blocks sending until the profile is filled. Profile TODOs stay TODO and visible. | ATS report parse check on every pack. |
| D11 — Q&A dodged the deciding questions | Years of experience computed from the start date ("2 years 2 months"); "Why this role" generated per job from the tailored result; strongest skill derived from verified Strong skills. | CLI + web verify: years answer is a number, verified; why-this-role names Meridian Labs and matched skills. |
| D12 — web rough edges | Summary dates are human-readable ("October 2024", not "2024-10"); no doubled-parentheses timezone; ticked skills are self-reported/unverified and do NOT count as matched. | Web verify: no `(Africa/Lagos (WAT` leak; unverified-skills pack scores 0% coverage, verdict "Do not apply". Browser: ticking Java shows "Java (Working, self-reported — unverified)". |
| D13 — verify suites could not catch D1–D5 | Both suites rewritten around the defects: 64 CLI checks, 35 web checks (was 22/21), covering adversarial JDs, real jobs, verdict consistency, Q&A flags, proof specificity. | `npm test` CLI 64/64, web 35/35. |
| D14 — result chain broken (no discovery/submit/follow-up/tracking) | Still no discovery, submission or auto-fill (by design — no auto-submit, no auto account creation, no CAPTCHA bypass). What changed: referral-first section, follow-up plan, funnel dashboard, volume guidance, and a send-ready gate, so the chain that exists is honest about where it stops. | See research fixes below. |

## Research fixes implemented (from the report, in rank order)

1. **Fit gate before any apply** — hard-stop checks with reasons: work authorisation, location (onsite vs remote), salary band vs posted range, seniority/minimum years, posting freshness, evidenced-skill coverage, title match. Below threshold the pack is generated as Drafted but the verdict is "Do not apply" — never send-ready.
2. **Referral finder** — proof pack section 3 on every pack: 1st/2nd-degree contacts, alumni, ex-colleagues at the target company + a draft intro request, presented as the primary CTA before Apply. Cites Ashby: referred ~40% vs cold ~3%.
3. **Freshness-first** — posted date parsed from the JD; age in days shown; hard warning after day 7, ghost signals after 30 days (Greenhouse: 18–22% of postings show no hiring activity). Sample JD has no date → "unknown", honestly.
4. **Truth-constrained tailoring** — unchanged architecture (profile vault is the only source of facts), strengthened by the unverified-skill rule in the web app.
5. **Triage, not match score** — title match yes/no, evidenced coverage, parse check, computed scan; proprietary score demoted to a labelled internal estimate.
6. **Real parse + knockout check** — parse check in every ATS report (what the parser sees: contact TODOs, bullet count, projects); knockout answers (auth/location/salary) are gate checks, never auto-guessed.
7. **Volume cap** — 5–10 tailored applications/day, max 2–3 per company, in the funnel dashboard and in every ATS report's "Before you send" list; the funnel warns if >3 packs exist for one company.
8. **Employer's own site** — advised in the proof pack (referral section) and the ATS report; no LinkedIn/Indeed automation anywhere.
9. **Proof of work** — unchanged concept, now conditional and specific (see D5).
10. **Post-apply workflow** — proof pack section 5: Day-7 follow-up draft, Day-14 final touch, max 2 touches, then close. Labelled as a nudge, never a promised lift.
11. **Honest funnel dashboard** — `applications/funnel.md`, regenerated on every run: packs by band/verdict, sent/interviews/offers, interviews per sent application (currently "no applications sent yet"), vs published benchmarks with sources: cold ~3% (CareerPlug 2025, 10m applications), tailored ~5.8% (Huntr 2025, 1.7m), referred ~40% (Ashby 2026, 38m).
12. **Safety rails** — no hidden text, no prompt injection, no guessed screening answers, no LinkedIn/Indeed automation (unchanged, still true).

## Test results

```bash
cd workspace/goals/custom-job-application-automation-that-maximises-interviews
npm test            # CLI: build + scripts/verify.mjs — 64/64 PASS
cd web && npm test  # web: build + scripts/verify-web.mjs — 35/35 PASS
```

## Adversarial + real-job results (CLI, profile as shipped — 15 TODO answers)

| Job | Coverage | Scan | Band | Verdict | Exit |
|---|---|---|---|---|---|
| Meridian Labs Frontend Engineer (sample, fictional) | 91% (10/11) | 75 | High | Apply with proof — not send-ready (email/phone/auth/salary/start/notice TODO) | 2 |
| TalentHop Software Engineer I (real, no skills in JD) | not scorable | 65 | Medium | Apply with proof — not send-ready | 2 |
| YouHired Senior Fullstack (real, .NET/Vue/Azure) | 0% (0/18) | 70 | Low | Do not apply — Senior-level role; profile shows 2 years 2 months | 2 |
| PerfectFit Inc Frontend Engineer (perfect match) | 100% | 75 | High | Apply with proof — not send-ready (profile TODOs only) | 2 |
| BankCore Senior Java Backend (Java/Spring/K8s, 8+ yrs) | 0% | 65 | Low | Do not apply — JD asks for 8+ years; profile shows 2 years 2 months | 2 |
| Headerless paste (no Company/Role) | — | — | — | Refused, exit 1, no pack written | 1 |
| Headerless + `--company "Acme Health" --role "Frontend Developer"` | 92% | 75 | High | Apply with proof — not send-ready | 2 |
| Empty file | — | — | — | Refused, exit 1 | 1 |

## Browser check (headless Chromium, production build, 2026-12-01)

Local Chromium (`/opt/meta-chromium/chrome` via puppeteer-core, Hatch WebGL
policy args, production build served from `file://` — the cloud browser
cannot reach the VM's localhost, as before):

- Landing renders; "Try the demo profile + sample job" loads the demo.
- Clearing Company and clicking Generate shows "Company and Role are required" (first attempt failed only because the test cleared the wrong Company field — the experience one — and was fixed).
- Ticking Java shows "Java (Working, self-reported — unverified)".
- Generate shows: Verdict "Apply with proof — not send-ready", Band High, Title match No, Evidenced coverage 91%, internal estimate 91/100, scan 75, fit 86 — with the full gate checklist and reasons. No gap footer in the resume preview.
- "Download all as ZIP" with the demo profile is gated: "ZIP download is gated until these are filled in your profile: email; phone; US work authorisation; visa sponsorship (yes/no)". Preview is not blocked.
- After filling email, phone, US authorisation and sponsorship, the ZIP downloads: `meridian-labs-frontend-engineer.zip`, 9 files, contents verified (resume.md ends at Projects, no footer; cover letter and ATS report carry the same verdict).
- 0 console errors, 0 page errors.

## Still NOT fixed / still needs the user

- **D10 — the profile is still thin.** One experience bullet, one project, zero metrics, no education, no email/phone. The gate now says this plainly (parse check + blockers), but no code can fill it. The 10 missing details are still: email, phone, LinkedIn, portfolio, salary expectation, US work authorisation + sponsorship, start date, notice period, US-hours overlap, React/TypeScript years.
- **No job discovery, no submission, no auto-fill** (by design — the constraints forbid auto-submit, auto account creation and CAPTCHA bypass). Zero real applications have been sent through HireProof; the funnel dashboard's "interviews per sent application" is honestly empty until the user sends one and marks it Applied.
- **No real PDF export** — still print-to-PDF from resume.html (audit fix 10, partially: the rest of the chain — submit checklist, follow-up reminders, reply tracking — is now in the pack/funnel as checklists, not as a running feature).
- **No send-ready pack exists yet for Abiodun**: every pack is "Apply with proof — not send-ready" or "Do not apply" until the profile TODOs are filled. TalentHop (Medium, not scorable) is the only plausible first send once the profile is complete.
- The sample JD has no posted date, so its freshness gate is "unknown" — real pasted JDs with a date get the day-7 / day-30 warnings.
