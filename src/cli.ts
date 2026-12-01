// HireProof v2 — CLI.
//   npm run build
//   npm run apply -- --job examples/sample-job.md [--profile profile/profile.json] [--out applications] [--company "X" --role "Y"]
//   node dist/cli.js verify --out applications   (checks the last run's outputs)
//
// The CLI never submits an application and never contacts any website.
// It writes a Drafted pack. Sending it is the user's job, after review.
// Exit code 0 = pack written AND send-ready. Exit code 1 = refused (bad JD
// or missing profile) — no pack written. Exit code 2 = pack written BUT
// not send-ready (gate verdict is not "Send-ready", or answers need review)
// — read the ATS report before sending.

import * as fs from "fs";
import * as path from "path";
import { parseJobDescription } from "./jd";
import { score, tailor } from "./tailor";
import { coverLetter, resumeHtml, resumeMarkdown, resumeText } from "./generators";
import { buildQaBank } from "./qa";
import { proofPack } from "./proof";
import { applicationDir, logApplication } from "./tracker";
import type { Profile, QaAnswer, Scores, TailoredResult } from "./types";
import { slugify } from "./types";

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

function loadProfile(file: string): Profile {
  if (!fs.existsSync(file)) {
    console.error(`Profile not found: ${file}\nCopy profile/profile.example.json to ${file} and fill it in.`);
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(file, "utf8")) as Profile;
}

function atsReport(p: Profile, t: TailoredResult, s: Scores, qa: QaAnswer[]): string {
  const g = s.gate;
  const lines: string[] = [];
  lines.push(`# ATS Report — ${t.job.role} at ${t.job.company}`);
  lines.push("");
  lines.push(`## Verdict: ${g.verdict}`);
  lines.push("");
  lines.push(`**${g.verdictReason}**`);
  lines.push("");
  lines.push(`- **Interview-likelihood band: ${s.band}** — a band, not a percentage and not a guarantee.`);
  lines.push(`- **Title match: ${g.titleMatch ? "Yes" : "No"}** — profile title "${p.identity.title}" vs role "${t.job.role}".`);
  lines.push(
    `- **Evidenced-skill coverage: ${g.evidencedCoverage === null ? "not scorable — the JD lists no specific technical skills" : `${g.evidencedCoverage}% of required skills verified in the profile`}**`,
  );
  lines.push(
    `- **HireProof internal keyword estimate: ${s.atsKeywordScore === null ? "not scorable" : `${s.atsKeywordScore}/100`}** — this is HireProof's own estimate, NOT an employer's ATS score. No major ATS publishes a score or auto-rejects on keyword text; knockout answers (authorisation, location, salary) are the real auto-filter.`,
  );
  lines.push(`- **6-second scan (computed from this resume's structure): ${s.scanScore}/100** — summary length, skills line, experience bullets, projects with links, contact completeness.`);
  lines.push(`- **Internal fit estimate: ${s.fitScore}/100** — secondary signal only. The verdict above is what to act on.`);
  lines.push("");
  lines.push("## Fit gate — every check, with the reason");
  for (const c of g.gateChecks) lines.push(`- [${c.status.toUpperCase()}] **${c.name}**: ${c.detail}`);
  lines.push("");
  lines.push("## Parse check — what an ATS parser sees in the resume");
  lines.push(g.parseCheck.pass ? "- Pass: standard headings, single column, contact and sections parse cleanly." : "");
  for (const issue of g.parseCheck.issues) lines.push(`- ${issue}`);
  lines.push("");
  lines.push("## Posting freshness");
  if (t.job.postedAgeDays === null) {
    lines.push(`- No posted date in the job description${t.job.postedDate ? ` (raw value: ${t.job.postedDate})` : ""} — check the posting is still live before applying.`);
  } else {
    lines.push(`- Posted: ${t.job.postedDate} (${t.job.postedAgeDays} day${t.job.postedAgeDays === 1 ? "" : "s"} ago).`);
    if (t.job.postedAgeDays > 30) lines.push("- Ghost signal: live 30+ days. Greenhouse data: 18–22% of postings show no hiring activity — verify it is still live.");
    else if (t.job.postedAgeDays > 7) lines.push("- Past the first week, when most interview invites go out — apply only if the fit is strong.");
  }
  if (t.job.sourceUrl) lines.push(`- Source: ${t.job.sourceUrl}`);
  lines.push("");
  lines.push(`## Matched skills (${t.matchedSkills.length}) — verified in the profile`);
  lines.push(t.matchedSkills.join(", ") || "None.");
  lines.push("");
  if (t.missingSkills.length) {
    lines.push(`## In the profile but unverified (${t.missingSkills.length}) — do not claim until verified`);
    lines.push(t.missingSkills.join(", "));
    lines.push("");
  }
  lines.push(`## Gap skills (${t.gapSkills.length}) — NOT on the resume`);
  lines.push(t.gapSkills.join(", ") || "None.");
  lines.push("");
  lines.push("## Top JD keywords");
  lines.push(t.job.keywords.join(", ") || "None.");
  lines.push("");
  lines.push(`## Q&A review: ${qa.filter((q) => q.needs_review).length} of ${qa.length} answers need review`);
  for (const q of qa.filter((x) => x.needs_review)) lines.push(`- NEEDS REVIEW: ${q.question} (${q.source})`);
  lines.push("");
  lines.push("## Before you send");
  lines.push("- [ ] Referral first: check LinkedIn for 1st/2nd-degree contacts, alumni or ex-colleagues at this company (proof pack, section 3) — referred candidates reach interview ~40% vs ~3% cold (Ashby).");
  lines.push("- [ ] Fix every blocker in the verdict above (email, phone, salary, work authorisation, sponsorship).");
  lines.push("- [ ] Build the demo in proof-pack.md and do the site audit — the proof pack is the point of HireProof.");
  lines.push("- [ ] Read the resume and cover letter once, out loud. Fix anything that is not true.");
  lines.push("- [ ] Volume: 5–10 tailored applications/day, max 2–3 per company. Apply on the employer's own site, not a job board.");
  lines.push("- [ ] After applying: Day-7 follow-up, Day-14 final touch, then close (proof pack, section 5).");
  lines.push("- [ ] Print resume.html to PDF from a browser (File > Print > Save as PDF) if the application needs a PDF.");
  lines.push("- [ ] Only then submit — and tell HireProof by updating applications/index.json status to Applied.");
  lines.push("");
  lines.push("## Benchmarks (for context, not promises)");
  lines.push("Cold ~3% interviews per application (CareerPlug 2025, 10m applications) · Tailored ~5.8% (Huntr 2025, 1.7m) · Referred ~40% (Ashby 2026, 38m). Your own funnel is in applications/funnel.md.");
  return lines.join("\n");
}

function qaMarkdown(qa: QaAnswer[]): string {
  const lines = ["# Screening Q&A — answers from the profile vault", ""];
  for (const q of qa) {
    lines.push(`## ${q.question}`);
    lines.push(`**Answer:** ${q.answer}`);
    lines.push(`**Source:** ${q.source} | **Confidence:** ${q.confidence}${q.needs_review ? " | **NEEDS REVIEW**" : ""}`);
    lines.push("");
  }
  return lines.join("\n");
}

function cmdApply(): number {
  const jobFile = arg("--job", "examples/sample-job.md");
  const profileFile = arg("--profile", "profile/profile.json");
  const outRoot = arg("--out", "applications");
  const overrides = {
    company: arg("--company", ""),
    role: arg("--role", ""),
    location: arg("--location", ""),
  };
  const profile = loadProfile(profileFile);
  let job;
  try {
    job = parseJobDescription(jobFile, overrides);
  } catch (e) {
    console.error(`HireProof refused this job description: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
  const tailored = tailor(job, profile);
  const qa = buildQaBank(profile, tailored);
  const scores = score(tailored, profile, qa);

  const dir = applicationDir(outRoot, tailored);
  const id = `${slugify(job.company)}-${slugify(job.role)}`;
  fs.writeFileSync(path.join(dir, "resume.md"), resumeMarkdown(profile, tailored));
  fs.writeFileSync(path.join(dir, "resume.html"), resumeHtml(profile, tailored));
  fs.writeFileSync(path.join(dir, "resume.txt"), resumeText(profile, tailored));
  fs.writeFileSync(path.join(dir, "cover-letter.md"), coverLetter(profile, tailored, scores));
  fs.writeFileSync(path.join(dir, "qa-answers.md"), qaMarkdown(qa));
  fs.writeFileSync(path.join(dir, "qa-answers.json"), JSON.stringify(qa, null, 2) + "\n");
  fs.writeFileSync(path.join(dir, "ats-report.md"), atsReport(profile, tailored, scores, qa));
  fs.writeFileSync(path.join(dir, "proof-pack.md"), proofPack(profile, tailored, scores));
  fs.writeFileSync(
    path.join(dir, "job.json"),
    JSON.stringify(
      {
        company: job.company,
        role: job.role,
        location: job.location,
        seniority: job.seniority,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        keywords: job.keywords,
        salaryMentioned: job.salaryMentioned,
        sourceFile: job.sourceFile,
        postedDate: job.postedDate,
        postedAgeDays: job.postedAgeDays,
        sourceUrl: job.sourceUrl,
        minYears: job.minYears,
        verdict: scores.gate.verdict,
        verdictReason: scores.gate.verdictReason,
        band: scores.band,
        titleMatch: scores.titleMatch,
        evidencedCoverage: scores.evidencedCoverage,
        internalKeywordEstimate: scores.atsKeywordScore,
        scanScore: scores.scanScore,
        fitScore: scores.fitScore,
      },
      null,
      2,
    ) + "\n",
  );
  logApplication(outRoot, {
    id,
    company: job.company,
    role: job.role,
    location: job.location,
    seniority: job.seniority,
    ats_keyword_score: scores.atsKeywordScore,
    fit_score: scores.fitScore,
    band: scores.band,
    verdict: scores.gate.verdict,
    evidenced_coverage: scores.evidencedCoverage,
    title_match: scores.titleMatch,
    posted_age_days: job.postedAgeDays,
    folder: dir,
    status: "Drafted",
    created_at: new Date().toISOString(),
    source_job_file: jobFile,
    needs_review_count: qa.filter((q) => q.needs_review).length,
  });

  const needsReview = qa.filter((q) => q.needs_review).length;
  console.log(`HireProof v2 — pack written to ${dir}`);
  console.log(`  Role: ${job.role} at ${job.company} (${job.location}, ${job.seniority})`);
  console.log(`  Verdict: ${scores.gate.verdict} — ${scores.gate.verdictReason}`);
  console.log(`  Band: ${scores.band} · Title match: ${scores.gate.titleMatch ? "yes" : "no"} · Evidenced coverage: ${scores.evidencedCoverage === null ? "not scorable" : `${scores.evidencedCoverage}%`} · Scan: ${scores.scanScore}/100 (computed)`);
  console.log(`  Matched: ${tailored.matchedSkills.join(", ") || "none"}`);
  console.log(`  Gaps (not claimed): ${tailored.gapSkills.join(", ") || "none"}`);
  console.log(`  Q&A: ${qa.length} answers, ${needsReview} need review`);
  if (scores.gate.verdict !== "Send-ready") {
    console.log(`  ⚠  Not send-ready: ${scores.gate.verdictReason}`);
    return 2;
  }
  return 0;
}

function cmdVerify(): number {
  const outRoot = arg("--out", "applications");
  const expected = ["resume.md", "resume.html", "resume.txt", "cover-letter.md", "qa-answers.md", "qa-answers.json", "ats-report.md", "proof-pack.md", "job.json"];
  const indexPath = path.join(outRoot, "index.json");
  if (!fs.existsSync(indexPath)) {
    console.error(`No ${indexPath} — run the apply command first.`);
    return 1;
  }
  const entries = JSON.parse(fs.readFileSync(indexPath, "utf8")) as Array<{ folder: string }>;
  let failures = 0;
  for (const e of entries) {
    for (const f of expected) {
      const p = path.join(e.folder, f);
      if (!fs.existsSync(p) || fs.statSync(p).size === 0) {
        console.error(`FAIL: missing or empty ${p}`);
        failures++;
      }
    }
    const resume = fs.readFileSync(path.join(e.folder, "resume.md"), "utf8");
    if (/will guarantee|guarantees (you|an interview)|guaranteed to (get|land|win)|100%.*interview/i.test(resume)) {
      console.error(`FAIL: resume in ${e.folder} contains a guarantee claim`);
      failures++;
    }
    // v2: the resume must not carry the internal gap footer.
    if (/Gaps \(not claimed on this resume\)|Tailored for .* by HireProof/i.test(resume)) {
      console.error(`FAIL: resume in ${e.folder} still carries the internal gap footer`);
      failures++;
    }
  }
  if (failures === 0) console.log(`VERIFY OK: ${entries.length} application pack(s), all ${expected.length} files present and non-empty, no guarantee claims, no gap footer on any resume.`);
  return failures === 0 ? 0 : 1;
}

function main(): void {
  const cmd = process.argv[2];
  if (cmd === "apply") process.exit(cmdApply());
  if (cmd === "verify") process.exit(cmdVerify());
  console.log("HireProof v2\n\nUsage:\n  npm run apply -- --job examples/sample-job.md [--profile profile/profile.json] [--out applications] [--company \"X\" --role \"Y\"]\n  node dist/cli.js verify --out applications\n");
  process.exit(1);
}

main();
