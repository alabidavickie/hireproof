// HireProof v2 — verify script (npm test).
// Runs the full flow end-to-end on the sample job (twice), the two real
// jobs, and the adversarial JDs — and asserts the things the v1 suite
// could not catch (audit D1–D5, D13): no gap footer on any resume, an
// honest cover letter, Q&A confidence flags matching content, headerless
// and empty JDs refused, and one verdict everywhere.
// Exit 0 = all pass.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, statSync, mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const root = process.cwd();
const outDir = join(root, "applications", "meridian-labs-frontend-engineer");
const expected = ["resume.md", "resume.html", "resume.txt", "cover-letter.md", "qa-answers.md", "qa-answers.json", "ats-report.md", "proof-pack.md", "job.json"];

let failures = 0;
let total = 0;
function check(ok, label) {
  total++;
  console.log(`${ok ? "PASS" : "FAIL"} — ${label}`);
  if (!ok) failures++;
}

/** Run the CLI; returns { status, stdout }. */
function runCli(args) {
  try {
    const out = execSync(`node dist/cli.js apply ${args}`, { stdio: "pipe", encoding: "utf8" });
    return { status: 0, stdout: out };
  } catch (e) {
    return { status: e.status, stdout: (e.stdout || "") + (e.stderr || "") };
  }
}

function readPack(dir, file) {
  return readFileSync(join(dir, file), "utf8");
}

// --- Sample job, twice (dedup check) ---
for (let run = 1; run <= 2; run++) {
  const r = runCli("--job examples/sample-job.md --profile profile/profile.json --out applications");
  check(r.status === 2, `sample run ${run} exits 2 (pack written, not send-ready)`);
}

for (const f of expected) {
  const p = join(outDir, f);
  check(existsSync(p) && statSync(p).size > 0, `${f} exists and is non-empty`);
}

const resume = readPack(outDir, "resume.md");
const resumeHtml = readPack(outDir, "resume.html");
const resumeTxt = readPack(outDir, "resume.txt");
const cover = readPack(outDir, "cover-letter.md");
const proof = readPack(outDir, "proof-pack.md");
const ats = readPack(outDir, "ats-report.md");
const qa = JSON.parse(readPack(outDir, "qa-answers.json"));
const job = JSON.parse(readPack(outDir, "job.json"));

check(!/will guarantee|guarantees (you|an interview)|guaranteed to (get|land|win)|100%.*interview/i.test(resume + cover + proof + ats), "no output claims a guaranteed interview");
check(/Meridian Labs/.test(resume) && /Frontend Engineer/.test(resume), "resume names the exact role and company");
// D2: the internal gap footer is gone from ALL resume outputs.
check(!/Gaps \(not claimed on this resume\)|Tailored for .* by HireProof/i.test(resume), "D2 — resume.md has no gap footer");
check(!/Gaps \(not claimed on this resume\)|Tailored for .* by HireProof/i.test(resumeHtml), "D2 — resume.html has no gap footer");
check(!/Gaps \(not claimed on this resume\)|Tailored for .* by HireProof/i.test(resumeTxt), "D2 — resume.txt has no gap footer");
check(!/Web Performance|GraphQL/.test(resume), "D2 — no gap skill named anywhere on the resume");
check(!/2024-10/.test(resume) && /October 2024/.test(resume), "resume dates are human-readable (October 2024, not 2024-10)");
// D1: sample top 3 (React, TypeScript, Next.js) ARE all matched, so the
// strength sentence is allowed — and it names only matched skills.
check(/my strongest work is exactly what this role asks for: React, TypeScript, Next\.js/.test(cover), "D1 — cover letter claims only matched skills as strengths (sample)");
check(!/code behind it/i.test(cover), "D1 — cover letter does not claim 'the code behind it'");
check(job.evidencedCoverage === 91 && job.band === "High", `sample coverage 91%, band High (got ${job.evidencedCoverage}%, ${job.band})`);
check(job.scanScore === 75, `scan score is computed from resume structure (75, not the old constant 80) (got ${job.scanScore})`);
check(job.verdict === "Apply with proof — not send-ready", `sample verdict is one consistent verdict (got "${job.verdict}")`);
check(ats.includes(`## Verdict: ${job.verdict}`) && proof.includes(`**HireProof verdict: ${job.verdict}**`), "D7 — ATS report, proof pack and job.json carry the same verdict");
// D4/D11: Q&A confidence flags match content.
const authQ = qa.find((q) => q.question === "What is your current work authorisation status?");
check(authQ && authQ.needs_review === true && authQ.confidence === "needs_review", "D4 — TODO work-authorisation answer is needs_review, never verified");
check(qa.every((q) => (/TODO/i.test(q.answer) ? q.needs_review === true : true)), "D4 — every answer containing TODO is needs_review");
const yearsQ = qa.find((q) => q.question.startsWith("How many years of experience"));
check(yearsQ && /2 years 2 months/.test(yearsQ.answer) && yearsQ.needs_review === false, "D11 — years of experience computed as a number (2 years 2 months)");
const whyQ = qa.find((q) => q.question === "Why are you interested in this role?");
check(whyQ && !/TODO/.test(whyQ.answer) && /Meridian Labs/.test(whyQ.answer), "D11 — 'Why this role' is per-job, not TODO");
check(qa.length >= 20, `Q&A bank has ${qa.length} answers (>= 20)`);
check(qa.filter((q) => q.needs_review).length > 0, "Q&A bank honestly flags unfilled profile fields as needs_review");
// D5: proof pack is conditional and company-specific.
check(!/I built two things/i.test(proof) && !/\[live link\]|\[repo link\]|\[link\]/.test(proof), "D5 — proof pack claims nothing built and has no placeholder links");
check(/patient booking \/ scheduling flow/.test(proof), "D5 — audit checklist is company-specific (Meridian booking flow)");
check(/Referral first/.test(proof) && /40%/.test(proof), "research — proof pack has a referral section before Apply");
check(/Day 7/.test(proof) && /Day 14/.test(proof) && /max 2 touches/i.test(proof), "research — proof pack has a Day-7 / Day-14 follow-up plan, max 2 touches");
check(/demo/i.test(proof) && /audit/i.test(proof) && /outreach/i.test(proof), "proof pack has demo + audit + outreach");
check(/GraphQL/.test(ats), "ATS report honestly lists GraphQL as a gap, not a claimed skill");

const index = JSON.parse(readFileSync(join(root, "applications", "index.json"), "utf8"));
check(index.filter((e) => e.id === "meridian-labs-frontend-engineer").length === 1, "tracker has exactly 1 entry after 2 runs (no duplicates)");
check(existsSync(join(root, "applications", "applications.csv")), "applications.csv exists");
check(existsSync(join(root, "applications", "funnel.md")), "funnel dashboard exists");
const funnel = readFileSync(join(root, "applications", "funnel.md"), "utf8");
check(/~3%/.test(funnel) && /5\.8%/.test(funnel) && /~40%/.test(funnel), "funnel cites cold ~3% / tailored ~5.8% / referred ~40% benchmarks");
check(/5–10 tailored applications per day/.test(funnel) && /Max 2–3 applications per company/.test(funnel), "funnel shows volume guidance (5–10/day, max 2–3/company)");

// --- Real jobs ---
const th = runCli("--job examples/real-job-talent-hop.md --profile profile/profile.json --out applications");
check(th.status === 2, "TalentHop exits 2 (not send-ready)");
const thJob = JSON.parse(readPack(join(root, "applications", "talenthop-software-engineer-i"), "job.json"));
check(thJob.evidencedCoverage === null && thJob.band === "Medium", `TalentHop: not scorable, band Medium (got coverage ${thJob.evidencedCoverage}, ${thJob.band})`);
check(!/0\/100 here means 'not scorable'/.test(readPack(join(root, "applications", "talenthop-software-engineer-i"), "ats-report.md")), "D7 — no contradictory '0/100 means not scorable' line");
const thProof = readPack(join(root, "applications", "talenthop-software-engineer-i"), "proof-pack.md");
check(/learning tools for educators and students/.test(thProof), "D5 — TalentHop audit is about learning tools, not a generic checklist");

const yh = runCli("--job examples/real-job-youhired-senior-fullstack.md --profile profile/profile.json --out applications");
check(yh.status === 2, "YouHired exits 2 (Do not apply pack)");
const yhDir = join(root, "applications", "undisclosed-employer-via-youhired-health-ai-senior-software-engineer-fullstack");
const yhJob = JSON.parse(readPack(yhDir, "job.json"));
check(yhJob.verdict === "Do not apply" && yhJob.band === "Low" && yhJob.evidencedCoverage === 0, `YouHired: Do not apply, Low, 0% coverage (got ${yhJob.verdict}, ${yhJob.band}, ${yhJob.evidencedCoverage}%)`);
const yhCover = readPack(yhDir, "cover-letter.md");
check(/I would not send this application as-is/.test(yhCover), "D1 — YouHired cover letter says honestly it should not be sent");
check(!/my strongest work is exactly what this role asks for: Vue|my strongest work is exactly what this role asks for:.*AWS/.test(yhCover), "D1 — YouHired cover letter never claims Vue/AWS as strengths");
check(/do not send this letter/i.test(yhCover), "D7 — YouHired cover letter carries the Do not apply verdict");
const yhProof = readPack(yhDir, "proof-pack.md");
check(/Skip the audit for now/.test(yhProof) && !/demo of Agile/i.test(yhProof), "D5 — YouHired proof skips the audit (undisclosed employer) and has no 'demo of Agile'");
check(!/I built two things/i.test(yhProof), "D5 — YouHired proof claims nothing built");
check(/Java|Spring Boot|Kubernetes/.test(readPack(yhDir, "ats-report.md")), "D9 — expanded taxonomy recognises Java-family gaps on the YouHired pack");

// --- Adversarial JDs (temp out dir, so they don't pollute applications/) ---
const advOut = mkdtempSync(join(tmpdir(), "hireproof-verify-adv-"));
const pm = runCli(`--job examples/adversarial/perfect-match.md --profile profile/profile.json --out ${advOut}`);
check(pm.status === 2, "perfect-match exits 2 (not send-ready only because of profile TODOs)");
const pmJob = JSON.parse(readPack(join(advOut, "perfectfit-inc-frontend-engineer"), "job.json"));
check(pmJob.evidencedCoverage === 100 && pmJob.band === "High", `perfect-match: 100% coverage, High (got ${pmJob.evidencedCoverage}%, ${pmJob.band})`);

const sj = runCli(`--job examples/adversarial/senior-java.md --profile profile/profile.json --out ${advOut}`);
check(sj.status === 2, "senior-java exits 2 (Do not apply pack)");
const sjJob = JSON.parse(readPack(join(advOut, "bankcore-systems-senior-java-backend-engineer"), "job.json"));
check(sjJob.verdict === "Do not apply" && sjJob.band === "Low" && sjJob.evidencedCoverage === 0, `senior-java: Do not apply, Low, 0% (got ${sjJob.verdict}, ${sjJob.band}, ${sjJob.evidencedCoverage}%)`);
const sjAts = readPack(join(advOut, "bankcore-systems-senior-java-backend-engineer"), "ats-report.md");
check(/Java/.test(sjAts) && /Spring/.test(sjAts) && /Kubernetes/.test(sjAts), "D9 — senior-java gaps list Java, Spring (Spring Boot collapses to its alias group) and Kubernetes (taxonomy expanded)");
check(!/my strongest work is exactly what this role asks for: PostgreSQL/.test(readPack(join(advOut, "bankcore-systems-senior-java-backend-engineer"), "cover-letter.md")), "D1 — senior-java cover letter never claims PostgreSQL as a strength");

// D3: headerless and empty JDs are refused — exit 1, no pack written.
const before = readdirSync(advOut).length;
const hl = runCli(`--job examples/adversarial/headerless.md --profile profile/profile.json --out ${advOut}`);
check(hl.status === 1 && /Could not find the company and role/.test(hl.stdout), "D3 — headerless JD refused with exit 1 and a clear message");
check(readdirSync(advOut).length === before, "D3 — refused JD wrote no pack folder");
const hlOk = runCli(`--job examples/adversarial/headerless.md --company "Acme Health" --role "Frontend Developer" --profile profile/profile.json --out ${advOut}`);
check(hlOk.status === 2, "D3 — headerless JD works when Company/Role are supplied (--company/--role)");
const hlJob = JSON.parse(readPack(join(advOut, "acme-health-frontend-developer"), "job.json"));
check(hlJob.company === "Acme Health" && hlJob.role === "Frontend Developer", "D3 — supplied Company/Role are used, not guessed");
const em = runCli(`--job examples/adversarial/empty.md --profile profile/profile.json --out ${advOut}`);
check(em.status === 1 && /empty or too short/.test(em.stdout), "D3 — empty JD refused with exit 1");

if (failures > 0) { console.error(`\nVERIFY FAILED: ${failures} of ${total} check(s)`); process.exit(1); }
console.log(`\nVERIFY OK — ${total}/${total} checks passed.`);
