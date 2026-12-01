// HireProof v2 — resume + cover letter generators.
// Outputs: ATS-safe single-column HTML (print it to PDF from a browser),
// Markdown, and plain text. No PDF is faked: there is no PDF library in v2,
// and the README says so. Every fact comes from the profile vault; every
// placeholder stays a visible TODO in the output so it can never be sent
// by accident with invented contact details.
//
// v2 fixes (audit D1/D2):
// - The resume ends at Projects. The internal matched/gap footer is GONE
//   from resume.md, resume.html and resume.txt — gaps live in the internal
//   ATS report only, never on the resume.
// - The cover letter only claims MATCHED skills as strengths. It never
//   claims "my strongest work is exactly what this role asks for: [top 3
//   required skills]" unless all 3 are actually matched. If 0 required
//   skills match, it says so honestly and advises not to apply.
// - "and the code behind it" is gone: the proof pack is a plan to build,
//   not finished work, and the letter says so.

import { formatMonthYear, isPlaceholder } from "./types";
import type { Profile, Scores, TailoredResult } from "./types";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Strip any sentence containing TODO from a project description before it
 *  reaches a resume or cover letter. A TODO is profile work, never
 *  application content. The TODO itself stays in profile.json. */
function cleanDescription(s: string): string {
  return s
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !/TODO/i.test(sentence))
    .join(" ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function contactLine(p: Profile): string {
  const parts = [p.identity.location, `Timezone: ${p.identity.timezone}`];
  parts.push(isPlaceholder(p.identity.email) ? "[TODO — add your email]" : p.identity.email);
  parts.push(isPlaceholder(p.identity.phone) ? "[TODO — add your phone]" : p.identity.phone);
  const gh = p.evidence_links.github;
  const pf = p.evidence_links.portfolio;
  if (!isPlaceholder(gh)) parts.push(`GitHub: ${gh}`);
  if (!isPlaceholder(pf)) parts.push(`Portfolio: ${pf}`);
  return parts.join("  |  ");
}

export function resumeMarkdown(p: Profile, t: TailoredResult): string {
  const lines: string[] = [];
  lines.push(`# ${p.identity.name}`);
  lines.push(`${p.identity.title} — ${contactLine(p)}`);
  lines.push("");
  lines.push("## Summary");
  lines.push(t.summary);
  lines.push("");
  lines.push(`## Skills (ordered to match ${t.job.company} — ${t.job.role})`);
  lines.push(t.orderedSkills.join(" · "));
  lines.push("");
  lines.push("## Experience");
  for (const e of p.experience) {
    lines.push(`### ${e.role} — ${e.company} (${formatMonthYear(e.start)} – ${e.end})`);
    lines.push(`${e.location}`);
    lines.push("");
    for (const b of t.chosenBullets) lines.push(`- ${b}`);
    lines.push("");
  }
  if (t.chosenProjects.length) {
    lines.push("## Projects");
    for (const proj of t.chosenProjects) {
      lines.push(`### ${proj.name}`);
      lines.push(cleanDescription(proj.description));
      lines.push(`Stack: ${proj.stack.join(", ")}`);
      if (!isPlaceholder(proj.url)) lines.push(`Link: ${proj.url}`);
      lines.push("");
    }
  }
  // The resume ends here. No internal footer: matched skills and gaps are
  // HireProof's working notes and belong in ats-report.md only.
  return lines.join("\n").trimEnd() + "\n";
}

export function resumeText(p: Profile, t: TailoredResult): string {
  // Plain text = the Markdown with markup stripped, for ATS paste-in forms.
  return resumeMarkdown(p, t)
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/_/g, "");
}

export function resumeHtml(p: Profile, t: TailoredResult): string {
  const md = resumeMarkdown(p, t);
  const body = md
    .split("\n")
    .map((line) => {
      if (line.startsWith("# ")) return `<h1>${esc(line.slice(2))}</h1>`;
      if (line.startsWith("## ")) return `<h2>${esc(line.slice(3))}</h2>`;
      if (line.startsWith("### ")) return `<h3>${esc(line.slice(4))}</h3>`;
      if (line.startsWith("- ")) return `<li>${esc(line.slice(2))}</li>`;
      if (line.trim() === "") return "";
      if (line.startsWith("---")) return "<hr>";
      return `<p>${esc(line)}</p>`;
    })
    .join("\n")
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(p.identity.name)} — Resume — ${esc(t.job.role)} at ${esc(t.job.company)}</title>
<style>
  body{font-family:system-ui,Arial,sans-serif;max-width:720px;margin:32px auto;padding:0 20px;color:#111;line-height:1.5}
  h1{font-size:26px;margin-bottom:2px} h2{font-size:15px;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:24px}
  h3{font-size:15px;margin-bottom:2px} p,li{font-size:14px} ul{padding-left:20px}
  @media print{body{margin:0;max-width:none}}
</style></head><body>
${body}
</body></html>
`;
}

export function coverLetter(p: Profile, t: TailoredResult, s?: Scores): string {
  const requiredMatched = t.matchedSkills.filter((m) => t.job.requiredSkills.includes(m));
  const top3 = t.job.requiredSkills.slice(0, 3);
  const top3AllMatched = top3.length > 0 && top3.every((r) => t.matchedSkills.includes(r));
  const exp1 = t.chosenBullets[0] ?? `my ${p.identity.title.toLowerCase()} work`;
  const exp2 = t.chosenBullets[1] ?? "my UI/UX evaluation work";
  const proj = t.chosenProjects[0];
  const gapLine = t.gapSkills.length
    ? `I am upfront about one gap: ${t.gapSkills[0]} is not yet in my daily toolkit, and the proof pack with this application shows how I would close it on a real task for ${t.job.company}.`
    : "";

  // The strength sentence may only name skills that are actually matched.
  let strengthSentence: string;
  if (top3AllMatched) {
    strengthSentence = `I am a ${p.identity.title} based in ${p.identity.location}, and my strongest work is exactly what this role asks for: ${top3.join(", ")}.`;
  } else if (requiredMatched.length > 0) {
    strengthSentence = `I am a ${p.identity.title} based in ${p.identity.location}. My verified strengths that match this role are: ${requiredMatched.slice(0, 3).join(", ")}.`;
  } else if (t.job.requiredSkills.length > 0) {
    strengthSentence = `I am a ${p.identity.title} based in ${p.identity.location}. I am upfront: none of the role's listed required skills are verified in my profile yet, so I would not send this application as-is — see the ATS report that comes with this pack.`;
  } else {
    strengthSentence = `I am a ${p.identity.title} based in ${p.identity.location}. This job description lists no specific technical skills, so I cannot show a skill match here — the ATS report explains what can and cannot be checked.`;
  }

  const email = isPlaceholder(p.identity.email) ? "[TODO — add your email]" : p.identity.email;
  const phone = isPlaceholder(p.identity.phone) ? "[TODO — add your phone]" : p.identity.phone;
  const verdictNote =
    s && s.gate.verdict === "Do not apply"
      ? `[HireProof note — do not send this letter: ${s.gate.verdictReason}]`
      : s && s.gate.verdict !== "Send-ready"
        ? `[HireProof note — not send-ready yet: ${s.gate.verdictReason}]`
        : null;

  const lines = [
    `${p.identity.name}`,
    `${p.identity.location} | ${email} | ${phone}`,
    ``,
    ...(verdictNote ? [verdictNote, ``] : []),
    `Dear ${t.job.company} hiring team,`,
    ``,
    `I am applying for the ${t.job.role} role at ${t.job.company}. ${strengthSentence}`,
    ``,
    `In my freelance work I have ${exp1.charAt(0).toLowerCase() + exp1.slice(1)} I also bring ${exp2.charAt(0).toLowerCase() + exp2.slice(1)} — the habit of judging an interface the way a real user will, not just the way it looks in a design file.${proj ? ` A recent example is ${proj.name}: ${cleanDescription(proj.description)}` : ""}`,
    ``,
    `${gapLine}`,
    ``,
    `I work from ${p.identity.location} — ${p.identity.timezone}${isPlaceholder(p.standard_answers.willing_to_work_us_hours) ? "" : ` and ${p.standard_answers.willing_to_work_us_hours.toLowerCase()}`}. I have attached a tailored resume, and — unlike a standard application — a short proof pack: a demo plan for your stack and a public-site audit checklist. Both are plans to build, not finished work yet — there is no demo or audit link until that work exists. I would rather show the work than describe it.`,
    ``,
    `Thank you for considering my application. I would welcome the chance to discuss the role.`,
    ``,
    `Kind regards,`,
    `${p.identity.name}`,
  ];
  return lines
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");
}
