// Build the full 9-file application pack in the browser, using the same
// engine as the HireProof CLI (src/engine/*). The ATS report and Q&A
// markdown are the CLI's formats, reproduced here so a web pack and a CLI
// pack for the same profile + JD are the same documents.

import { parseJobDescriptionText, withOverrides } from "../engine/jd";
import { score, tailor } from "../engine/tailor";
import { coverLetter, resumeHtml, resumeMarkdown, resumeText } from "../engine/generators";
import { buildQaBank } from "../engine/qa";
import { proofPack } from "../engine/proof";
import { isPlaceholder, slugify, type Profile, type QaAnswer, type Scores, type TailoredResult } from "../engine/types";

export interface Pack {
  id: string;
  company: string;
  role: string;
  tailored: TailoredResult;
  scores: Scores;
  qa: QaAnswer[];
  needsReview: number;
  files: Record<string, string>;
}

/** What is missing before the ZIP may be downloaded: contact + work
 *  authorisation only (per the launch spec). Other TODOs (salary, start
 *  date, screening answers) still block the *verdict* — the pack is
 *  marked not send-ready — but they do not block the download. The
 *  preview is never blocked. */
export function zipBlockers(profile: Profile, _qa: QaAnswer[]): string[] {
  const missing: string[] = [];
  if (isPlaceholder(profile.identity.email)) missing.push("email");
  if (isPlaceholder(profile.identity.phone)) missing.push("phone");
  if (isPlaceholder(profile.availability.work_authorisation.united_states)) missing.push("US work authorisation");
  if (isPlaceholder(profile.availability.work_authorisation.requires_sponsorship_now_or_future)) missing.push("visa sponsorship (yes/no)");
  return missing;
}

export function atsReport(p: Profile, t: TailoredResult, s: Scores, qa: QaAnswer[]): string {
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
  lines.push("- [ ] Only then submit.");
  lines.push("");
  lines.push("## Benchmarks (for context, not promises)");
  lines.push("Cold ~3% interviews per application (CareerPlug 2025, 10m applications) · Tailored ~5.8% (Huntr 2025, 1.7m) · Referred ~40% (Ashby 2026, 38m).");
  return lines.join("\n");
}

export function qaMarkdown(qa: QaAnswer[]): string {
  const lines = ["# Screening Q&A — answers from the profile vault", ""];
  for (const q of qa) {
    lines.push(`## ${q.question}`);
    lines.push(`**Answer:** ${q.answer}`);
    lines.push(`**Source:** ${q.source} | **Confidence:** ${q.confidence}${q.needs_review ? " | **NEEDS REVIEW**" : ""}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function buildPack(
  profile: Profile,
  jdText: string,
  overrides: { company?: string; role?: string; location?: string },
): Pack {
  // Overrides go INTO the parser: a headerless paste is only usable when
  // the user has filled in Company + Role themselves.
  const job = parseJobDescriptionText(jdText, "pasted job description", overrides);
  const jobWithOverrides = withOverrides(job, overrides);
  const tailored = tailor(jobWithOverrides, profile);
  const qa = buildQaBank(profile, tailored);
  const scores = score(tailored, profile, qa);
  const id = `${slugify(jobWithOverrides.company)}-${slugify(jobWithOverrides.role)}`;
  const files: Record<string, string> = {
    "resume.md": resumeMarkdown(profile, tailored),
    "resume.html": resumeHtml(profile, tailored),
    "resume.txt": resumeText(profile, tailored),
    "cover-letter.md": coverLetter(profile, tailored, scores),
    "qa-answers.md": qaMarkdown(qa),
    "qa-answers.json": JSON.stringify(qa, null, 2) + "\n",
    "ats-report.md": atsReport(profile, tailored, scores, qa),
    "proof-pack.md": proofPack(profile, tailored, scores),
    "job.json": JSON.stringify(
      {
        company: jobWithOverrides.company,
        role: jobWithOverrides.role,
        location: jobWithOverrides.location,
        seniority: jobWithOverrides.seniority,
        requiredSkills: jobWithOverrides.requiredSkills,
        preferredSkills: jobWithOverrides.preferredSkills,
        keywords: jobWithOverrides.keywords,
        salaryMentioned: jobWithOverrides.salaryMentioned,
        sourceFile: jobWithOverrides.sourceFile,
        postedDate: jobWithOverrides.postedDate,
        postedAgeDays: jobWithOverrides.postedAgeDays,
        sourceUrl: jobWithOverrides.sourceUrl,
        minYears: jobWithOverrides.minYears,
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
  };
  return {
    id,
    company: jobWithOverrides.company,
    role: jobWithOverrides.role,
    tailored,
    scores,
    qa,
    needsReview: qa.filter((q) => q.needs_review).length,
    files,
  };
}
