// HireProof v2 — screening Q&A bank.
// 24 standard application questions, answered ONLY from the profile vault.
// Each answer carries its source and a confidence tag.
//
// v2 fixes (audit D4/D11):
// - needs_review is true if TODO appears ANYWHERE in the answer, not just
//   at the start — the v1 check missed "nigeria: TODO …" and certified a
//   100% TODO work-authorisation answer as "verified".
// - Years of experience are COMPUTED from the profile start date
//   (Oct 2024 -> ~2 years 2 months in Dec 2026), not answered with a
//   meta-instruction.
// - "Why are you interested in this role?" is generated per job from the
//   tailored result, not left TODO.

import { formatMonthYear, isPlaceholder, yearsOfExperienceText } from "./types";
import type { Profile, QaAnswer, TailoredResult } from "./types";

export function buildQaBank(p: Profile, t?: TailoredResult): QaAnswer[] {
  const a = p.availability;
  const auth = a.work_authorisation;
  // Each field must say TODO when it is empty/unfilled — otherwise the
  // combined answer ("united_states: ; requires_sponsorship: ") contains
  // no TODO marker and the v1 bug returns: a blank answer certified
  // "verified" (the web demo profile has empty strings, not TODO text).
  const authText = Object.entries(auth)
    .map(([k, v]) => `${k}: ${isPlaceholder(v) ? `TODO — fill in availability.work_authorisation.${k}` : v}`)
    .join("; ");
  const salary = isPlaceholder(p.salary.expectation)
    ? "TODO — fill in salary.expectation in profile/profile.json"
    : p.salary.expectation;

  const exp0 = p.experience[0];
  const expYears = exp0 ? yearsOfExperienceText(exp0.start) : null;
  const yearsAnswer =
    expYears && exp0
      ? `${expYears} as a ${exp0.role} (${exp0.company}, since ${formatMonthYear(exp0.start)}).`
      : "TODO — fill in profile.experience with your role and start date before answering this.";

  const strongSkills = p.skills.filter((s) => s.level === "Strong" && s.verified).map((s) => s.name);
  const strongest =
    strongSkills.length > 0
      ? `${strongSkills.join(", ")} — backed by real work in the profile.`
      : "TODO — fill in profile.skills with verified strengths before answering this.";

  const whyThisRole = t
    ? t.matchedSkills.length > 0
      ? `This ${t.job.role} role at ${t.job.company} matches my verified strengths in ${t.matchedSkills.slice(0, 3).join(", ")}.` +
        (t.chosenProjects[0] ? ` My closest real work is ${t.chosenProjects[0].name}.` : "") +
        ` The proof pack with this application shows what I would build for ${t.job.company} specifically.`
      : `Honestly, no verified match to this role's listed requirements yet — see the ATS report. Do not use a generic interest statement for this application.`
    : "TODO — answer per job from the tailored result, not from a generic bank.";

  const rows: Array<[string, string, string]> = [
    ["What is your full name?", p.identity.name, "profile.identity.name"],
    ["What is your email address?", p.identity.email, "profile.identity.email"],
    ["What is your phone number?", p.identity.phone, "profile.identity.phone"],
    ["Where are you based?", `${p.identity.location} (Timezone: ${p.identity.timezone})`, "profile.identity.location"],
    ["Are you authorised to work in the United States?", auth["united_states"] ?? "TODO — fill in availability.work_authorisation.united_states", "profile.availability.work_authorisation.united_states"],
    ["Will you now or in the future require visa sponsorship to work in the US?", auth["requires_sponsorship_now_or_future"] ?? "TODO — fill in availability.work_authorisation.requires_sponsorship_now_or_future", "profile.availability.work_authorisation.requires_sponsorship_now_or_future"],
    ["What is your current work authorisation status?", authText, "profile.availability.work_authorisation"],
    ["Are you open to fully remote work?", p.standard_answers.preferred_work_mode === "Remote" ? `Yes — I work fully remotely from ${p.identity.location}.` : "TODO — fill in standard_answers.preferred_work_mode", "profile.standard_answers.preferred_work_mode"],
    ["Can you work US business hours / overlap with a US team?", p.standard_answers.willing_to_work_us_hours ?? "TODO — fill in standard_answers.willing_to_work_us_hours", "profile.standard_answers.willing_to_work_us_hours"],
    ["Are you open to relocation?", p.standard_answers.open_to_relocation ?? "TODO — fill in standard_answers.open_to_relocation", "profile.standard_answers.open_to_relocation"],
    ["What are your salary expectations?", salary, "profile.salary.expectation"],
    ["When can you start?", a.start_date, "profile.availability.start_date"],
    ["What is your notice period?", a.notice_period, "profile.availability.notice_period"],
    [`How many years of experience do you have as a ${p.identity.title}?`, yearsAnswer, "profile.experience[0] (computed from start date)"],
    ["How many years have you worked with React?", "TODO — add React years to the profile before answering this. React is listed as a Working skill backed by client/project work, but no year count is verified.", "profile.skills (React) — years NOT verified"],
    ["How many years have you worked with TypeScript?", "TODO — add TypeScript years to the profile before answering this. TypeScript is listed as a Working skill backed by client/project work, but no year count is verified.", "profile.skills (TypeScript) — years NOT verified"],
    ["What is your strongest skill?", strongest, "profile.skills (Strong, verified)"],
    ["Describe a project you are proud of.", (() => { const pr = p.projects.find((x) => x.name.trim() !== "" && !x.name.toUpperCase().startsWith("TODO")); return pr ? `${pr.name}: ${pr.description} Stack: ${pr.stack.join(", ")}.` : "TODO — fill in profile.projects with a real project."; })(), "profile.projects"],
    ["What is your GitHub profile?", p.evidence_links.github, "profile.evidence_links.github"],
    ["What is your LinkedIn profile?", p.evidence_links.linkedin, "profile.evidence_links.linkedin"],
    ["Do you have a portfolio website?", p.evidence_links.portfolio, "profile.evidence_links.portfolio"],
    ["Why are you interested in this role?", whyThisRole, t ? "per-job — tailored result" : "per-job — see cover letter"],
    ["Are you currently employed?", (() => { const e = p.experience[0]; return e && e.start && !isPlaceholder(e.start) ? `${e.role} at ${e.company} (${formatMonthYear(e.start)} – ${e.end}).` : "TODO — fill in profile.experience."; })(), "profile.experience[0]"],
    ["Do you have experience working with US-based clients or teams?", "TODO — answer truthfully in the profile before using this. Do not claim US client work that is not documented.", "profile — NOT verified"],
  ];

  return rows.map(([question, answer, source]) => {
    // A TODO anywhere in the answer means it needs review — including
    // answers assembled from several fields ("nigeria: TODO …").
    const needsReview = isPlaceholder(answer) || /TODO/i.test(answer) || answer.trim() === "";
    return {
      question,
      answer,
      source,
      confidence: needsReview ? "needs_review" : "verified",
      needs_review: needsReview,
    } as QaAnswer;
  });
}
