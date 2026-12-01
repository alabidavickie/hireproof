// HireProof v2 — shared types.
// Rule enforced everywhere in this codebase: a claim may only appear in an
// output if it is in the profile vault (verified) or in the job description.
// Anything else is a gap, a TODO, or a `needs_review` answer — never a fact.
// v2 change: the hero metric is the FIT GATE (hard-stop eligibility), not a
// proprietary "ATS score". No number in this codebase is an employer's ATS
// score — every score is labelled as HireProof's own internal estimate.

export interface Skill {
  name: string;
  level: "Strong" | "Working" | "Learning";
  /** true = backed by real work in the profile (project / client work).
   *  In the web app, a skill a visitor merely ticks is verified: false —
   *  self-reported, unverified — until it came from an imported profile. */
  verified: boolean;
}

export interface Experience {
  role: string;
  company: string;
  start: string; // e.g. "2024-10"
  end: string; // e.g. "Present"
  location: string;
  bullets: string[];
}

export interface Project {
  name: string;
  description: string;
  stack: string[];
  url: string;
}

export interface Profile {
  identity: {
    name: string;
    title: string;
    location: string;
    timezone: string;
    email: string;
    phone: string;
  };
  availability: {
    notice_period: string;
    start_date: string;
    work_authorisation: Record<string, string>;
  };
  salary: { currency: string; expectation: string; note: string };
  skills: Skill[];
  experience: Experience[];
  other_experience?: Array<{ role: string; where: string; detail: string }>;
  education?: Array<{ field: string; institution: string; year: string; detail: string }>;
  projects: Project[];
  evidence_links: { github: string; linkedin: string; portfolio: string; projects: string[] };
  standard_answers: Record<string, string>;
}

export interface JobDescription {
  raw: string;
  company: string;
  role: string;
  location: string;
  seniority: string;
  requiredSkills: string[];
  preferredSkills: string[];
  keywords: string[]; // top keywords by frequency, for the ATS report
  salaryMentioned: string;
  sourceFile: string;
  /** Date the posting was published, as written in the JD (null if absent). */
  postedDate: string | null;
  /** Whole days between the posted date and today (null if no date given). */
  postedAgeDays: number | null;
  /** First URL found in the JD text (source posting), if any. */
  sourceUrl: string | null;
  /** Minimum years of experience the JD asks for (null if not stated). */
  minYears: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  isRemote: boolean;
  isOnsite: boolean;
  isHybrid: boolean;
  isUndisclosed: boolean;
}

export interface TailoredResult {
  job: JobDescription;
  matchedSkills: string[];
  missingSkills: string[]; // in JD and in profile, but NOT verified
  gapSkills: string[]; // required by JD, not in profile at all
  summary: string;
  orderedSkills: string[]; // verified skills only — never on the resume otherwise
  chosenProjects: Project[];
  chosenBullets: string[];
}

export type GateStatus = "pass" | "fail" | "unknown" | "warn";

export interface GateCheck {
  name: string;
  status: GateStatus;
  detail: string;
}

export interface ParseCheck {
  pass: boolean;
  issues: string[];
}

export type Verdict = "Do not apply" | "Apply with proof — not send-ready" | "Send-ready";

export interface GateResult {
  verdict: Verdict;
  verdictReason: string;
  titleMatch: boolean;
  /** % of required JD skills verified in the profile; null = not scorable. */
  evidencedCoverage: number | null;
  gateChecks: GateCheck[];
  parseCheck: ParseCheck;
  hardFails: string[];
  /** Things that must be fixed before the pack may be sent. */
  blockers: string[];
  sendReady: boolean;
}

export interface Scores {
  /** HireProof's own internal keyword estimate — null when the JD lists no
   *  skills to match against. This is NOT an employer's ATS score: no major
   *  ATS publishes a score, and none auto-rejects on keyword text. */
  atsKeywordScore: number | null;
  /** Computed from the actual resume structure (summary length, skills line,
   *  bullets, projects with links, contact completeness) — not a constant. */
  scanScore: number;
  /** Weighted internal estimate, 0-100. A diagnostic, not a prediction. */
  fitScore: number;
  /** Band only — never a percentage chance of an interview. */
  band: "Low" | "Medium" | "High";
  reasons: string[];
  gate: GateResult;
  titleMatch: boolean;
  evidencedCoverage: number | null;
}

export interface QaAnswer {
  question: string;
  answer: string;
  source: string; // profile field, or "TODO — fill in profile"
  confidence: "verified" | "profile" | "needs_review";
  needs_review: boolean;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "unknown";
}

/** A value is a placeholder if it is empty or starts with TODO. */
export function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const v = value.trim();
  return v === "" || v.toUpperCase().startsWith("TODO");
}

/** "2024-10" -> "October 2024". Returns the input unchanged if unparseable. */
export function formatMonthYear(ym: string | undefined): string {
  if (!ym) return "";
  const m = ym.trim().match(/^(\d{4})-(\d{1,2})$/);
  if (!m) return ym;
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[Number(m[2]) - 1] ?? ""} ${m[1]}`.trim();
}

/** Whole months between a "YYYY-MM" start and a reference date (default now). */
export function monthsSince(start: string | undefined, ref: Date = new Date()): number | null {
  if (!start) return null;
  const m = start.trim().match(/^(\d{4})-(\d{1,2})$/);
  if (!m) return null;
  const startDate = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return (ref.getFullYear() - startDate.getFullYear()) * 12 + (ref.getMonth() - startDate.getMonth());
}

/** "2 years 2 months" from a "YYYY-MM" start; null if the start is unusable. */
export function yearsOfExperienceText(start: string | undefined, ref: Date = new Date()): string | null {
  const months = monthsSince(start, ref);
  if (months === null || months < 0) return null;
  const y = Math.floor(months / 12);
  const mo = months % 12;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y} year${y === 1 ? "" : "s"}`);
  if (mo > 0 || y === 0) parts.push(`${mo} month${mo === 1 ? "" : "s"}`);
  return parts.join(" ");
}
