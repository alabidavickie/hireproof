// HireProof v2 — job description parser.
// Input: a pasted JD (plain text / Markdown file). Output: structured facts
// extracted ONLY from that text. If a field cannot be found it is never
// guessed — and in v2 the parser REFUSES the JD instead of generating a
// pack for a company called "Frontend Developer" (audit D3):
//   - empty / near-empty text -> throw
//   - company or role not found (and not supplied via overrides) -> throw
//     with instructions to fill in Company / Role (CLI: --company/--role).

import { SKILL_ALIASES, SKILL_GROUPS, SKILL_TAXONOMY, normaliseSkill } from "./skills";
import type { JobDescription } from "./types";

const SENIORITY_WORDS = ["Junior", "Mid-Level", "Mid", "Senior", "Lead", "Principal", "Staff"];

export interface JobOverrides {
  company?: string;
  role?: string;
  location?: string;
}

function firstMatch(text: string, re: RegExp): string | undefined {
  const m = text.match(re);
  if (!m) return undefined;
  return m[1].trim().replace(/\*+$/g, "").trim() || undefined;
}

function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const skill of SKILL_TAXONOMY) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (re.test(lower)) found.push(skill);
  }
  // Alias forms ("Node", "Postgres", "K8s") count as the taxonomy skill.
  for (const [alias, canonical] of Object.entries(SKILL_ALIASES)) {
    if (found.includes(canonical)) continue;
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (re.test(lower)) found.push(canonical);
  }
  return [...new Set(found)];
}

/** Collapse alias groups in a skill list: if a JD names ASP.NET, ASP.NET
 *  Core and .NET, that is one capability, not three requirements — keep the
 *  first-appearing member. Same for Accessibility/WCAG. */
function collapseAliasGroups(skills: string[]): string[] {
  const out: string[] = [];
  for (const s of skills) {
    const group = SKILL_GROUPS.find((g) => g.includes(s));
    if (group && out.some((o) => group.includes(o))) continue;
    out.push(s);
  }
  return out;
}

function splitRequiredPreferred(text: string, skills: string[]): { required: string[]; preferred: string[] } {
  const lines = text.split(/\r?\n/);
  let section = "required";
  const required = new Set<string>();
  const preferred = new Set<string>();
  for (const line of lines) {
    const l = line.toLowerCase();
    if (/nice to have|preferred|bonus|plus\b|desirable/.test(l)) section = "preferred";
    if (/requirements|must have|required|what you.?ll bring|qualifications/.test(l)) section = "required";
    for (const skill of skills) {
      if (line.toLowerCase().includes(skill.toLowerCase())) {
        (section === "preferred" ? preferred : required).add(skill);
      }
    }
  }
  for (const s of skills) if (!required.has(s) && !preferred.has(s)) required.add(s);
  const byAppearance = (a: string, b: string) =>
    text.toLowerCase().indexOf(a.toLowerCase()) - text.toLowerCase().indexOf(b.toLowerCase());
  return {
    required: collapseAliasGroups([...required].sort(byAppearance)),
    preferred: collapseAliasGroups([...preferred].sort(byAppearance)),
  };
}

function topKeywords(text: string, excludeWords: string[], limit = 15): string[] {
  const stop = new Set(
    ("the and for with you will our are has have this that from your work team role experience years year we you'll our company job remote full time benefits health dental vision paid about also their they them then than when where which what your you're we're it's its into over under more most other some such only just can could should would may might must shall per via using use used based join looking hire hiring apply application candidate ideal strong deep proven excellent great best etc real note fictional sample file end test").split(" "),
  );
  const excluded = new Set(excludeWords.map((w) => w.toLowerCase()));
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/)) {
    if (word.length < 3 || stop.has(word) || excluded.has(word) || /^\d+$/.test(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([w]) => w);
}

function parseSalary(text: string): { min: number | null; max: number | null; mentioned: string } {
  const range = text.match(/\$([\d,]+)\s*[-–—]\s*\$?([\d,]+)/);
  if (range) {
    return {
      min: Number(range[1].replace(/,/g, "")),
      max: Number(range[2].replace(/,/g, "")),
      mentioned: range[0],
    };
  }
  const single = text.match(/(\$[\d,]+(?:\s*(?:per year|\/year|annually))?)/i);
  if (single) {
    const n = Number(single[1].replace(/[$,]/g, "").replace(/\s.*$/, ""));
    return { min: n, max: n, mentioned: single[1] };
  }
  return { min: null, max: null, mentioned: "Not stated in the job description" };
}

function parsePostedDate(text: string): { postedDate: string | null; postedAgeDays: number | null } {
  const raw =
    firstMatch(text, /(?:Published|Posted|Date posted|Date):\s*(.+)/i) ?? null;
  if (!raw) return { postedDate: null, postedAgeDays: null };
  const d = new Date(raw.replace(/\*+$/g, "").trim());
  if (Number.isNaN(d.getTime())) return { postedDate: raw, postedAgeDays: null };
  const age = Math.floor((Date.now() - d.getTime()) / 86400000);
  return { postedDate: raw, postedAgeDays: age >= 0 ? age : 0 };
}

/** Core parser shared by the file and text entry points. Throws on bad input. */
export function parseJobDescriptionText(
  raw: string,
  sourceFile = "pasted job description",
  overrides: JobOverrides = {},
): JobDescription {
  if (!raw || raw.trim().length < 50) {
    throw new Error(
      "That job description is empty or too short to tailor from (under 50 characters). " +
        "Paste the full posting — requirements, nice-to-haves, what you'll do — and try again. No pack was generated.",
    );
  }

  // Heading "# Role — Company" (the format of the sample JD). Split it
  // properly: the left side is the role, the right side the company.
  // The v1 code took the whole heading as the role and the left side as
  // the company — hence a company called "Frontend Developer".
  const heading = raw.match(/^#\s+(.+?)\s+[-–—]\s+(.+)$/m);
  const company =
    overrides.company?.trim() ||
    firstMatch(raw, /Company:\s*\**\s*(.+)/i) ||
    (heading ? heading[2].trim() : undefined) ||
    undefined;
  const role =
    overrides.role?.trim() ||
    firstMatch(raw, /(?:Role|Position|Title):\s*\**\s*(.+)/i) ||
    (heading ? heading[1].trim() : undefined) ||
    undefined;

  if (!company || !role) {
    throw new Error(
      "Could not find the company and role in this job description. " +
        "HireProof will not guess them — a pack addressed to the wrong company is worse than no pack. " +
        "Fill in the Company and Role fields" +
        (sourceFile.includes("/") || sourceFile.endsWith(".md")
          ? " (CLI: re-run with --company \"<name>\" --role \"<title>\")"
          : "") +
        " and try again. No pack was generated.",
    );
  }

  const location =
    overrides.location?.trim() ||
    firstMatch(raw, /Location:\s*\**\s*(.+)/i) ||
    (/\bremote\b/i.test(raw) ? "Remote (as stated in the job description)" : "Not stated in the job description");
  const seniority =
    SENIORITY_WORDS.find((w) => new RegExp(`\\b${w}\\b`, "i").test(raw)) ?? "Not stated in the job description";
  const salary = parseSalary(raw);
  const { postedDate, postedAgeDays } = parsePostedDate(raw);
  const urlMatch = raw.match(/https?:\/\/[^\s)>\]]+/);
  const minYearsMatch = raw.match(/(\d+)\+?\s*years?(?:\s+of)?(?:\s+professional)?\s+experience/i);

  const skills = extractSkills(raw);
  const { required, preferred } = splitRequiredPreferred(raw, skills);
  const excludeWords = `${company} ${role}`.split(/[^a-zA-Z]+/).filter(Boolean);

  return {
    raw,
    company,
    role,
    location,
    seniority,
    requiredSkills: required,
    preferredSkills: preferred,
    keywords: topKeywords(raw, excludeWords),
    salaryMentioned: salary.mentioned,
    sourceFile,
    postedDate,
    postedAgeDays,
    sourceUrl: urlMatch ? urlMatch[0] : null,
    minYears: minYearsMatch ? Number(minYearsMatch[1]) : null,
    salaryMin: salary.min,
    salaryMax: salary.max,
    isRemote: /\bremote\b/i.test(raw),
    isOnsite: /\bonsite\b|\bon-site\b|\bin[ -]office\b/i.test(raw),
    isHybrid: /\bhybrid\b/i.test(raw),
    isUndisclosed: /undisclosed/i.test(company),
  };
}

/** Apply user-supplied Company / Role / Location fields over the parsed values. */
export function withOverrides(job: JobDescription, o: { company?: string; role?: string; location?: string }): JobDescription {
  return {
    ...job,
    company: o.company?.trim() || job.company,
    role: o.role?.trim() || job.role,
    location: o.location?.trim() || job.location,
  };
}
