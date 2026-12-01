// HireProof v2 — tailor engine + fit gate.
// Deterministic, no LLM, no API key. Every decision is traceable:
// matched = in JD AND in profile (verified) · missing = in JD, in profile
// but not verified · gap = in JD, not in the profile at all.
// Gaps are reported honestly in the ATS report — the engine NEVER adds a
// skill, metric or employer to the resume.
//
// v2 changes (audit D1/D2/D6/D7/D8/D9 + research fixes 1/5):
// - Alias groups are evaluated against the FULL matched set (two passes),
//   so WCAG is never a gap when Accessibility is matched (D8).
// - The resume summary claims ONLY matched skills as strengths, and never
//   names gaps — gaps live in the ATS report only (D1/D2).
// - The proprietary "ATS score" is gone as a hero metric. The hero is the
//   FIT GATE: hard-stop eligibility (work auth, location, salary band,
//   seniority/years, posting freshness) + title match + evidenced-skill
//   coverage + a parse check. One verdict, one reason, everywhere (D7).
// - The 6-second scan score is computed from the actual resume structure,
//   not a constant (D6). The numeric fit score survives only as a secondary
//   internal estimate, labelled as HireProof's own — never as an employer's
//   ATS score, because no major ATS publishes one.

import type { GateCheck, JobDescription, Profile, QaAnswer, Scores, TailoredResult, Verdict } from "./types";
import { formatMonthYear, isPlaceholder, monthsSince, yearsOfExperienceText } from "./types";
import { coveredByGroup, normaliseSkill, SKILL_GROUPS } from "./skills";

export function tailor(job: JobDescription, profile: Profile): TailoredResult {
  const profileSkills = new Map(profile.skills.map((s) => [normaliseSkill(s.name), s]));
  const jdSkills = [...new Set([...job.requiredSkills, ...job.preferredSkills])];

  // Pass 1 — classify against the profile only.
  const matched: string[] = [];
  const missing: string[] = [];
  const candidates: string[] = [];
  for (const skill of jdSkills) {
    const hit = profileSkills.get(normaliseSkill(skill));
    if (hit && hit.verified) matched.push(skill);
    else if (hit) missing.push(skill);
    else candidates.push(skill);
  }
  // Pass 2 — gaps, evaluated against the FULL matched set (not matched-so-far),
  // and alias-covered skills count as matched (WCAG via Accessibility).
  const gap: string[] = [];
  for (const skill of candidates) {
    if (coveredByGroup(skill, matched)) {
      if (!matched.includes(skill)) matched.push(skill);
    } else {
      gap.push(skill);
    }
  }

  // Collapse alias groups in the gaps: if "Testing" and "E2E Testing" are
  // both gaps, list the broadest one once.
  const collapsedGap: string[] = [];
  for (const g of gap) {
    const group = SKILL_GROUPS.find((gr) => gr.includes(g));
    if (group) {
      const firstPresent = group.find((m) => gap.includes(m));
      if (firstPresent !== g) continue;
    }
    collapsedGap.push(g);
  }

  const jdOrder = [...new Set([...job.requiredSkills, ...job.preferredSkills])];
  // Resume skills line: verified skills only, JD-matched first.
  const verifiedNames = profile.skills.filter((s) => s.verified).map((s) => s.name);
  const orderedSkills = [
    ...jdOrder.filter((s) => matched.includes(s)),
    ...verifiedNames.filter((n) => !jdOrder.includes(n)),
  ];

  // Projects: best first = most stack overlap with the JD.
  const jdSkillSet = new Set(jdOrder.map(normaliseSkill));
  const chosenProjects = [...profile.projects]
    .filter((p) => p.name.trim() !== "" && !p.name.toUpperCase().startsWith("TODO"))
    .sort(
      (a, b) =>
        b.stack.filter((s) => jdSkillSet.has(normaliseSkill(s))).length -
        a.stack.filter((s) => jdSkillSet.has(normaliseSkill(s))).length,
    );

  // Experience bullets: real bullets only — TODO bullets are profile work
  // still to do, never resume content.
  const allBullets = profile.experience.flatMap((e) => e.bullets).filter((b) => !b.trim().toUpperCase().startsWith("TODO"));
  const chosenBullets = [...allBullets].sort((a, b) => {
    const scoreBullet = (t: string) =>
      matched.filter((s) => t.toLowerCase().includes(s.toLowerCase())).length +
      job.keywords.filter((k) => t.toLowerCase().includes(k)).length;
    return scoreBullet(b) - scoreBullet(a);
  });

  // Summary: claim ONLY matched skills as strengths. Never name gaps here —
  // gaps belong in the internal ATS report, never on the resume.
  const exp0 = profile.experience[0];
  const since = exp0 && exp0.start && !isPlaceholder(exp0.start)
    ? `working as a ${exp0.role} since ${formatMonthYear(exp0.start)}`
    : "working in software development";
  // Strengths: the JD's top matched requirements, in JD order — the skills
  // the role asks for first, that the profile actually verifies. (Strong-
  // first ordering made the summary lead with CSS/HTML/JS while the cover
  // letter led with React/TypeScript/Next.js.)
  const strengths = matched
    .filter((s) => job.requiredSkills.includes(s))
    .slice(0, 3);
  const summary =
    matched.length > 0
      ? `${profile.identity.title} based in ${profile.identity.location}, ${profile.identity.timezone}, ${since}. ` +
        `Verified strengths that match this ${job.role} role at ${job.company}: ${strengths.join(", ") || matched.slice(0, 3).join(", ")}.`
      : `${profile.identity.title} based in ${profile.identity.location}, ${profile.identity.timezone}, ${since}. ` +
        `Applying for the ${job.role} role at ${job.company}. No verified match to the role's listed requirements yet — see the ATS report before sending.`;

  return {
    job,
    matchedSkills: [...new Set(matched)],
    missingSkills: [...new Set(missing)],
    gapSkills: [...new Set(collapsedGap)],
    summary,
    orderedSkills,
    chosenProjects,
    chosenBullets,
  };
}

/** Title match: the profile title and the JD role are the same job, allowing
 *  for "Frontend Developer" vs "Frontend Engineer" style near-matches only
 *  when every word of the shorter title appears in the longer one. */
export function titleMatches(profileTitle: string, role: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const a = norm(profileTitle);
  const b = norm(role);
  if (!a || !b) return false;
  if (a === b) return true;
  // "Frontend Developer" vs "Frontend Engineer": shares the domain word but
  // not the role word — that is NOT a match. Only a true subset counts.
  const aWords = new Set(a.split(" "));
  const bWords = new Set(b.split(" "));
  const subset = (small: Set<string>, big: Set<string>) => [...small].every((w) => big.has(w));
  return subset(aWords, bWords) || subset(bWords, aWords);
}

/** 6-second scan, computed from the actual resume structure. */
export function computeScanScore(t: TailoredResult, p: Profile): number {
  let scan = 0;
  const words = t.summary.split(/\s+/).filter(Boolean).length;
  if (words >= 25 && words <= 200) scan += 25;
  else if (words > 0) scan += 10;
  if (t.orderedSkills.length >= 5) scan += 10;
  // …and how many of them are actually matched to this JD (job-sensitive,
  // so the score is not the same constant for every pack from one profile).
  const matchedInSkills = t.orderedSkills.filter((s) => t.matchedSkills.includes(s)).length;
  if (matchedInSkills >= 3) scan += 10;
  else if (matchedInSkills >= 1) scan += 5;
  if (t.chosenBullets.length >= 2) scan += 20;
  else if (t.chosenBullets.length === 1) scan += 10;
  if (t.chosenProjects.some((pr) => !isPlaceholder(pr.url))) scan += 20;
  else if (t.chosenProjects.length >= 1) scan += 10;
  if (!isPlaceholder(p.identity.email) && !isPlaceholder(p.identity.phone)) scan += 15;
  return Math.min(100, scan);
}

export function score(tailored: TailoredResult, profile: Profile, qa: QaAnswer[] = []): Scores {
  const job = tailored.job;
  const hasRequired = job.requiredSkills.length > 0;
  const totalRequired = job.requiredSkills.length;
  const requiredMatched = tailored.matchedSkills.filter((s) => job.requiredSkills.includes(s)).length;
  // HireProof's own internal keyword estimate — null when not scorable.
  const coverage: number | null = hasRequired ? Math.round((requiredMatched / totalRequired) * 100) : null;
  const scanScore = computeScanScore(tailored, profile);
  const fitScore = coverage !== null ? Math.round(coverage * 0.7 + scanScore * 0.3) : 50;

  const exp0 = profile.experience[0];
  const expMonths = monthsSince(exp0?.start);
  const expText = yearsOfExperienceText(exp0?.start) ?? "unknown";

  const checks: GateCheck[] = [];

  // 1. Work authorisation — the knockout question that decides US-remote
  //    applications. A TODO here is "unknown", never a pass.
  const authUS = (profile.availability.work_authorisation.united_states ?? "").trim();
  const jdNeedsAuth = /authori[sz]ed to work|work authori[sz]ation|sponsorship|must be (a )?us (citizen|resident)|eligible to work in the (us|united states)/i.test(job.raw);
  if (isPlaceholder(authUS)) {
    checks.push({
      name: "Work authorisation",
      status: "unknown",
      detail: "Work authorisation is not filled in — this is a knockout question on US applications and cannot be left blank.",
    });
  } else if (/not authori[sz]ed|not eligible|no work authori[sz]ation/i.test(authUS)) {
    checks.push({
      name: "Work authorisation",
      status: jdNeedsAuth || /united states|usa|\bus\b/i.test(job.location) ? "fail" : "warn",
      detail: "Profile says not authorised to work in the US, and this role is US-based / remote-US.",
    });
  } else {
    checks.push({ name: "Work authorisation", status: "pass", detail: `Work authorisation answered: ${authUS}` });
  }

  // 2. Location.
  if (job.isOnsite && !job.isRemote) {
    checks.push({ name: "Location", status: "fail", detail: "Role is onsite and the profile is remote-only from Lagos, Nigeria." });
  } else if (job.isHybrid) {
    checks.push({ name: "Location", status: "warn", detail: "Hybrid role — check the onsite days against a Lagos base before applying." });
  } else if (job.isRemote) {
    checks.push({ name: "Location", status: "pass", detail: "Remote role — matches a remote base in Lagos, Nigeria." });
  } else {
    checks.push({ name: "Location", status: "unknown", detail: "Location not stated in the job description — confirm remote/onsite before applying." });
  }

  // 3. Salary band vs posted range.
  const salaryText = (profile.salary.expectation ?? "").trim();
  const salaryNums = salaryText.match(/\$?([\d,]+)(?:\s*[-–]\s*\$?([\d,]+))?/);
  const expMin = salaryNums ? Number(salaryNums[1].replace(/,/g, "")) : null;
  if (isPlaceholder(salaryText) || expMin === null) {
    checks.push({ name: "Salary", status: "unknown", detail: "Salary expectation not filled in — cannot check it against the posted range." });
  } else if (job.salaryMin !== null && job.salaryMax !== null) {
    if (expMin > job.salaryMax) {
      checks.push({ name: "Salary", status: "fail", detail: `Salary expectation starts at $${expMin.toLocaleString()}, above the posted range $${job.salaryMin.toLocaleString()}–$${job.salaryMax.toLocaleString()}.` });
    } else {
      checks.push({ name: "Salary", status: "pass", detail: `Salary expectation ($${expMin.toLocaleString()}+) fits the posted range $${job.salaryMin.toLocaleString()}–$${job.salaryMax.toLocaleString()}.` });
    }
  } else {
    checks.push({ name: "Salary", status: "unknown", detail: "No salary range in the job description — confirm the band before applying." });
  }

  // 4. Seniority / minimum years.
  const seniorWords = ["Senior", "Lead", "Principal", "Staff"];
  const isSeniorRole = seniorWords.some((w) => new RegExp(`\\b${w}\\b`, "i").test(job.seniority)) || seniorWords.some((w) => new RegExp(`\\b${w}\\b`, "i").test(job.role));
  if (job.minYears !== null && expMonths !== null) {
    if (job.minYears * 12 > expMonths) {
      checks.push({ name: "Seniority / years", status: "fail", detail: `JD asks for ${job.minYears}+ years of experience; the profile shows ${expText}.` });
    } else {
      checks.push({ name: "Seniority / years", status: "pass", detail: `JD asks for ${job.minYears}+ years; the profile shows ${expText}.` });
    }
  } else if (isSeniorRole && expMonths !== null && expMonths < 60) {
    checks.push({ name: "Seniority / years", status: "fail", detail: `Senior-level role; the profile shows ${expText} of experience.` });
  } else if (isSeniorRole) {
    checks.push({ name: "Seniority / years", status: "unknown", detail: "Senior-level role and experience length could not be verified from the profile." });
  } else {
    checks.push({ name: "Seniority / years", status: "pass", detail: `No seniority mismatch detected (profile: ${expText}).` });
  }

  // 5. Posting freshness — ghost-job and staleness signals.
  if (job.postedAgeDays === null) {
    checks.push({ name: "Posting freshness", status: "unknown", detail: "No posted date in the job description — apply soon, and check the posting is still live first." });
  } else if (job.postedAgeDays > 30) {
    checks.push({ name: "Posting freshness", status: "warn", detail: `Posted ${job.postedAgeDays} days ago. Live 30+ days is a ghost-job signal (Greenhouse: 18–22% of postings show no hiring activity) — verify it is still live before applying.` });
  } else if (job.postedAgeDays > 7) {
    checks.push({ name: "Posting freshness", status: "warn", detail: `Posted ${job.postedAgeDays} days ago — past the first week, when most interview invites go out. Apply only if the fit is strong.` });
  } else {
    checks.push({ name: "Posting freshness", status: "pass", detail: `Posted ${job.postedAgeDays} day${job.postedAgeDays === 1 ? "" : "s"} ago — inside the first week.` });
  }

  // 6. Evidenced-skill coverage.
  if (coverage === null) {
    checks.push({ name: "Evidenced-skill coverage", status: "unknown", detail: "JD lists no specific technical skills, so coverage cannot be computed — it is not 0% fit." });
  } else if (coverage >= 70) {
    checks.push({ name: "Evidenced-skill coverage", status: "pass", detail: `${coverage}% of required skills (${requiredMatched}/${totalRequired}) are verified in the profile.` });
  } else if (coverage >= 40) {
    checks.push({ name: "Evidenced-skill coverage", status: "warn", detail: `Only ${coverage}% of required skills (${requiredMatched}/${totalRequired}) are verified in the profile.` });
  } else {
    checks.push({ name: "Evidenced-skill coverage", status: "fail", detail: `Only ${coverage}% of required skills (${requiredMatched}/${totalRequired}) are verified in the profile — gaps: ${tailored.gapSkills.join(", ") || "none listed"}.` });
  }

  // 7. Title match (reported, not a hard fail on its own).
  const titleMatch = titleMatches(profile.identity.title, job.role);
  checks.push({
    name: "Title match",
    status: titleMatch ? "pass" : "warn",
    detail: titleMatch
      ? `Profile title "${profile.identity.title}" matches the role "${job.role}".`
      : `Profile title "${profile.identity.title}" does not match the role "${job.role}" — recruiters triage on title first.`,
  });

  const hardFails = checks.filter((c) => c.status === "fail").map((c) => `${c.name}: ${c.detail}`);

  // Blockers: profile facts that must be filled before anything may be sent.
  const blockers: string[] = [];
  if (isPlaceholder(profile.identity.email)) blockers.push("email (TODO)");
  if (isPlaceholder(profile.identity.phone)) blockers.push("phone (TODO)");
  if (isPlaceholder(authUS)) blockers.push("work authorisation (TODO)");
  if (isPlaceholder(profile.salary.expectation)) blockers.push("salary expectation (TODO)");
  if (isPlaceholder(profile.availability.start_date)) blockers.push("start date (TODO)");
  if (isPlaceholder(profile.availability.notice_period)) blockers.push("notice period (TODO)");
  const needsReview = qa.filter((q) => q.needs_review).length;
  if (needsReview > 0) blockers.push(`${needsReview} screening answer(s) need review`);

  let verdict: Verdict;
  let verdictReason: string;
  if (hardFails.length > 0) {
    verdict = "Do not apply";
    verdictReason = hardFails[0];
  } else if (blockers.length > 0) {
    verdict = "Apply with proof — not send-ready";
    verdictReason = `Fix before sending: ${blockers.join("; ")}.`;
  } else {
    verdict = "Send-ready";
    verdictReason = "All fit gates pass and contact / authorisation details are filled in.";
  }

  const band: Scores["band"] =
    hardFails.length > 0 ? "Low" : coverage === null ? "Medium" : coverage >= 70 ? "High" : coverage >= 40 ? "Medium" : "Low";

  // Parse check: what an ATS parser actually sees in the resume text.
  const parseIssues: string[] = [];
  if (isPlaceholder(profile.identity.email) || isPlaceholder(profile.identity.phone)) {
    parseIssues.push("Contact details are TODO placeholders — an ATS would store a blank email/phone.");
  }
  if (tailored.chosenBullets.length < 2) parseIssues.push("Only one experience bullet — a 6-second scan learns almost nothing about impact.");
  if (tailored.chosenProjects.length === 0) parseIssues.push("No project on the resume.");
  const parseCheck = { pass: parseIssues.length === 0, issues: parseIssues };

  const reasons: string[] = checks.map((c) => `${c.name}: ${c.detail}`);
  reasons.push(`Verdict: ${verdict} — ${verdictReason}`);
  reasons.push(
    `Band ${band} is HireProof's own likelihood band (Low/Medium/High), not a percentage and not a guarantee. ` +
      `Cold applications reach interview about 3% of the time, tailored about 5.8%, referred about 40% (see the funnel dashboard).`,
  );
  if (parseIssues.length) reasons.push(`Parse check: ${parseIssues.join(" ")}`);

  return {
    atsKeywordScore: coverage,
    scanScore,
    fitScore,
    band,
    reasons,
    gate: {
      verdict,
      verdictReason,
      titleMatch,
      evidencedCoverage: coverage,
      gateChecks: checks,
      parseCheck,
      hardFails,
      blockers,
      sendReady: verdict === "Send-ready",
    },
    titleMatch,
    evidencedCoverage: coverage,
  };
}
