// Verify the web engine end-to-end in Node (no browser needed).
// Bundles src/lib/pack.ts + the demo profile + the sample JD with esbuild
// (shipped with Vite), runs it, and asserts the same 9-file pack the CLI
// produces — plus the v2 fixes: no gap footer, honest cover letter,
// Q&A confidence flags, headerless/empty JD refusal, ZIP gating, and
// ticked skills counting as self-reported/unverified.
// Run via `npm test` (which builds first). Exit 0 = all pass.

import { build } from "esbuild";
import { writeFileSync, readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(tmpdir(), "hireproof-web-verify-"));
const outJson = join(dir, "result.json");
const entry = `
import { writeFileSync } from "node:fs";
import { buildPack, zipBlockers } from ${JSON.stringify(join(ROOT, "src/lib/pack.ts"))};
import { demoProfile } from ${JSON.stringify(join(ROOT, "src/lib/profile.ts"))};
import { SAMPLE_JD } from ${JSON.stringify(join(ROOT, "src/lib/sample.ts"))};
const pack = buildPack(demoProfile(), SAMPLE_JD, { company: "Meridian Labs", role: "Frontend Engineer", location: "Remote — United States" });
const qa = pack.qa;
const out = {
  id: pack.id, coverage: pack.scores.evidencedCoverage, scan: pack.scores.scanScore,
  fit: pack.scores.fitScore, band: pack.scores.band, verdict: pack.scores.gate.verdict,
  titleMatch: pack.scores.titleMatch, qa: qa.length,
  needsReview: pack.needsReview, matched: pack.tailored.matchedSkills,
  gaps: pack.tailored.gapSkills,
  files: Object.fromEntries(Object.entries(pack.files).map(([k, v]) => [k, v.length])),
  resume: pack.files["resume.md"], resumeHtml: pack.files["resume.html"], resumeTxt: pack.files["resume.txt"],
  cover: pack.files["cover-letter.md"], proof: pack.files["proof-pack.md"], ats: pack.files["ats-report.md"],
  qaJson: qa, zipBlockers: zipBlockers(demoProfile(), qa),
};
// Refusals: empty JD and headerless JD without Company/Role must throw.
function tryBuild(jd, overrides) {
  try { buildPack(demoProfile(), jd, overrides); return "generated"; }
  catch (e) { return e.message; }
}
out.emptyRefused = tryBuild("", { company: "X", role: "Y" });
out.headerlessRefused = tryBuild("Frontend Developer\\n\\nWe need a Frontend Developer to rebuild our booking flow in React and Next.js, with accessibility and performance in mind. You will work with designers in Figma and ship a consistent design system for our clinics.", {});
out.headerlessWithOverrides = (() => {
  try {
    const p = buildPack(demoProfile(), "Frontend Developer\\n\\nWe need a Frontend Developer to rebuild our booking flow in React and Next.js, with accessibility and performance in mind. You will work with designers in Figma and ship a consistent design system for our clinics.", { company: "Acme Health", role: "Frontend Developer" });
    return p.company + " / " + p.role;
  } catch (e) { return "threw: " + e.message; }
})();
// Ticked (self-reported, unverified) skills must NOT count as matched.
const unverified = demoProfile();
unverified.skills = unverified.skills.map((s) => ({ ...s, verified: false }));
const unverifiedPack = buildPack(unverified, SAMPLE_JD, { company: "Meridian Labs", role: "Frontend Engineer", location: "Remote — United States" });
out.unverifiedCoverage = unverifiedPack.scores.evidencedCoverage;
out.unverifiedMatched = unverifiedPack.tailored.matchedSkills;
out.unverifiedVerdict = unverifiedPack.scores.gate.verdict;
writeFileSync(${JSON.stringify(outJson)}, JSON.stringify(out, null, 2));
`;
const entryPath = join(dir, "entry.ts");
writeFileSync(entryPath, entry);
const outPath = join(dir, "bundle.mjs");
await build({ entryPoints: [entryPath], bundle: true, platform: "node", format: "esm", outfile: outPath, logLevel: "silent" });
const run = spawnSync("node", [outPath], { encoding: "utf8" });
if (run.status !== 0) {
  console.error("FAIL: engine bundle threw\n" + run.stderr);
  process.exit(1);
}
const r = JSON.parse(readFileSync(outJson, "utf8"));
const checks = [];
const check = (name, ok) => checks.push([name, !!ok]);
const EXPECTED_FILES = ["resume.md", "resume.html", "resume.txt", "cover-letter.md", "qa-answers.md", "qa-answers.json", "ats-report.md", "proof-pack.md", "job.json"];
for (const f of EXPECTED_FILES) check(`${f} exists and is non-empty`, (r.files[f] ?? 0) > 0);
check("pack id is meridian-labs-frontend-engineer", r.id === "meridian-labs-frontend-engineer");
check("JD parser found React + TypeScript as required (coverage 91)", r.coverage === 91);
check("scan score is computed (75), not the old constant 80", r.scan === 75);
check("fit estimate 86, band High", r.fit === 86 && r.band === "High");
check("verdict is Apply with proof — not send-ready (profile TODOs)", r.verdict === "Apply with proof — not send-ready");
check("Q&A bank has 24 answers", r.qa === 24);
check("Q&A honestly flags unfilled profile fields as needs_review", r.needsReview > 0);
check("resume names the exact role and company", r.resume.includes("Frontend Engineer") && r.resume.includes("Meridian Labs"));
check("cover letter is ~250 words in range", r.cover.length > 1000 && r.cover.length < 2000);
check("proof pack has demo + audit + outreach", r.proof.includes("demo") && r.proof.includes("audit") && r.proof.includes("outreach"));
check("ATS honestly lists GraphQL as a gap, not a claimed skill", r.gaps.includes("GraphQL") && !r.resume.includes("GraphQL"));
check("no output claims a guaranteed interview", !/will guarantee|guarantees (you|an interview)|guaranteed to (get|land|win)|100%.*interview/i.test(r.resume + r.cover));
check("no TODO leaks into the cover letter body (contact header and the [HireProof note] may show TODO)", !/TODO/i.test(r.cover.split("\n").filter((l) => !l.startsWith("[HireProof note")).slice(2).join("\n")));
// v2 checks
check("D2 — no gap footer on resume.md/.html/.txt", !/Gaps \(not claimed on this resume\)|Tailored for .* by HireProof/i.test(r.resume + r.resumeHtml + r.resumeTxt));
check("D1 — cover letter claims only matched skills (React, TypeScript, Next.js)", /my strongest work is exactly what this role asks for: React, TypeScript, Next\.js/.test(r.cover));
check("D5 — proof claims nothing built, no placeholder links", !/I built two things/i.test(r.proof) && !/\[live link\]|\[repo link\]|\[link\]/.test(r.proof));
check("D5 — proof audit is company-specific (booking flow)", /patient booking \/ scheduling flow/.test(r.proof));
check("research — proof has referral + Day-7/Day-14 follow-up", /Referral first/.test(r.proof) && /Day 7/.test(r.proof) && /Day 14/.test(r.proof));
check("D4 — TODO work-authorisation answer is needs_review", (() => { const q = r.qaJson.find((x) => x.question === "What is your current work authorisation status?"); return q && q.needs_review === true && q.confidence === "needs_review"; })());
check("D11 — years computed as a number", (() => { const q = r.qaJson.find((x) => x.question.startsWith("How many years of experience")); return q && /2 years 2 months/.test(q.answer) && q.needs_review === false; })());
check("D3 — empty JD refused (throws)", /empty or too short/.test(r.emptyRefused));
check("D3 — headerless JD refused without Company/Role", /Could not find the company and role/.test(r.headerlessRefused));
check("D3 — headerless JD works with Company/Role supplied", r.headerlessWithOverrides === "Acme Health / Frontend Developer");
check("ZIP gated: demo profile is missing email, phone, authorisation", r.zipBlockers.length > 0 && r.zipBlockers.some((b) => b.includes("email")) && r.zipBlockers.some((b) => b.includes("phone")));
check("self-reported (unverified) skills do not count as matched", r.unverifiedCoverage === 0 && r.unverifiedMatched.length === 0 && r.unverifiedVerdict === "Do not apply");
check("no doubled-parentheses timezone leak in resume", !/\(Africa\/Lagos \(WAT/.test(r.resume));
let failures = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}`);
  if (!ok) failures++;
}
console.log(failures === 0 ? `\nVERIFY-WEB OK — ${checks.length}/${checks.length} checks passed.` : `\nVERIFY-WEB FAIL — ${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
