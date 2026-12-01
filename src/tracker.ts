// HireProof v2 — application tracker.
// One folder per application under applications/<company>-<role>/, plus a
// single append-only log (index.json + applications.csv) so the job search
// stays searchable. Status is forward-only in spirit: Drafted -> Applied ->
// Interview / Rejected / Offer. The tracker never auto-submits anything —
// "Applied" is only set when the user confirms they actually submitted.
//
// v2: the tracker also writes funnel.md — an honest funnel dashboard:
// applications by gate band and verdict, interviews per sent application,
// against the published benchmarks (cold ~3%, tailored ~5.8%, referred
// ~40%), with sources. No invented numbers: if nothing has been sent yet,
// the dashboard says so.

import * as fs from "fs";
import * as path from "path";
import type { Scores, TailoredResult, Verdict } from "./types";
import { slugify } from "./types";

export interface TrackerEntry {
  id: string;
  company: string;
  role: string;
  location: string;
  seniority: string;
  ats_keyword_score: number | null;
  fit_score: number;
  band: Scores["band"];
  verdict: Verdict;
  evidenced_coverage: number | null;
  title_match: boolean;
  posted_age_days: number | null;
  folder: string;
  status: "Drafted" | "Applied" | "Interview" | "Rejected" | "Offer";
  created_at: string;
  source_job_file: string;
  needs_review_count: number;
}

export function applicationDir(outRoot: string, t: TailoredResult): string {
  const dir = path.join(outRoot, `${slugify(t.job.company)}-${slugify(t.job.role)}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function logApplication(outRoot: string, entry: TrackerEntry): void {
  fs.mkdirSync(outRoot, { recursive: true });
  const jsonPath = path.join(outRoot, "index.json");
  const entries: TrackerEntry[] = fs.existsSync(jsonPath)
    ? (JSON.parse(fs.readFileSync(jsonPath, "utf8")) as TrackerEntry[])
    : [];
  const existing = entries.findIndex((e) => e.id === entry.id);
  if (existing >= 0) entries[existing] = entry;
  else entries.push(entry);
  fs.writeFileSync(jsonPath, JSON.stringify(entries, null, 2) + "\n");

  const csvPath = path.join(outRoot, "applications.csv");
  const header = "id,company,role,location,band,verdict,evidenced_coverage,title_match,posted_age_days,ats_keyword_score,fit_score,status,created_at,folder\n";
  const csv =
    header +
    entries
      .map((e) =>
        [e.id, e.company, e.role, e.location, e.band, e.verdict ?? "", e.evidenced_coverage ?? "", e.title_match ?? "", e.posted_age_days ?? "", e.ats_keyword_score ?? "", e.fit_score, e.status, e.created_at, e.folder]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n") +
    "\n";
  fs.writeFileSync(csvPath, csv);
  writeFunnelDashboard(outRoot, entries);
}

/** Honest funnel dashboard, regenerated on every log. Benchmarks are the
 *  published figures from the research report — cited, never invented. */
export function writeFunnelDashboard(outRoot: string, entries: TrackerEntry[]): void {
  const byBand = { High: 0, Medium: 0, Low: 0 } as Record<string, number>;
  const byVerdict = {} as Record<string, number>;
  const byStatus = {} as Record<string, number>;
  const byCompany = {} as Record<string, number>;
  for (const e of entries) {
    byBand[e.band] = (byBand[e.band] ?? 0) + 1;
    byVerdict[e.verdict ?? "unknown"] = (byVerdict[e.verdict ?? "unknown"] ?? 0) + 1;
    byStatus[e.status] = (byStatus[e.status] ?? 0) + 1;
    byCompany[e.company] = (byCompany[e.company] ?? 0) + 1;
  }
  const sent = entries.filter((e) => e.status !== "Drafted").length;
  const interviews = entries.filter((e) => e.status === "Interview" || e.status === "Offer").length;
  const offers = entries.filter((e) => e.status === "Offer").length;
  const rate = sent > 0 ? ((interviews / sent) * 100).toFixed(1) : null;
  const overCap = Object.entries(byCompany).filter(([, n]) => n > 3);

  const lines: string[] = [];
  lines.push("# HireProof funnel — your own numbers vs published benchmarks");
  lines.push("");
  lines.push("No interview is guaranteed. This dashboard exists so you can see whether your own rate is above or below what the data says is normal — and what to change if it is below.");
  lines.push("");
  lines.push(`- **Packs generated:** ${entries.length} (High ${byBand.High}, Medium ${byBand.Medium}, Low ${byBand.Low})`);
  lines.push(`- **Verdicts:** ${Object.entries(byVerdict).map(([v, n]) => `${v}: ${n}`).join(" · ") || "none yet"}`);
  lines.push(`- **Sent:** ${sent} · **Interviews:** ${interviews} · **Offers:** ${offers}`);
  lines.push(
    rate === null
      ? `- **Interviews per sent application:** no applications sent yet — send one and mark it Applied in index.json, and this number becomes real.`
      : `- **Interviews per sent application:** ${rate}% (${interviews}/${sent})`,
  );
  lines.push("");
  lines.push("## Published benchmarks (for comparison — not promises)");
  lines.push("");
  lines.push("| Channel | Interviews per application | Source |");
  lines.push("| --- | --- | --- |");
  lines.push("| Cold online application | ~3% (~33 applications per interview) | CareerPlug 2025 Recruiting Metrics Report, 10m applications |");
  lines.push("| Tailored application | ~5.8% (~17 per interview) | Huntr 2025, 1.7m applications |");
  lines.push("| Referred application | ~40% | Ashby 2026 Talent Trends, 38m applications |");
  lines.push("");
  lines.push("At the cold rate, 30 sent applications would be expected to produce about 1 interview; at the tailored rate, about 2; referred, about 12. Those are averages across thousands of seekers, not a promise for any one application.");
  lines.push("");
  lines.push("## Volume guidance");
  lines.push("");
  lines.push("- **Cap: 5–10 tailored applications per day.** Above that, quality falls faster than volume helps (Huntr: 11–20 applications ran at 8–9% interview rate; over 100 ran at 2.4–2.6%).");
  lines.push("- **Max 2–3 applications per company.** Recruiters see your full history at their company; 8+ applications to one company ran at 2.4% each vs 5.9% for one.");
  if (overCap.length) {
    lines.push(`- **Warning:** you have more than 3 packs for: ${overCap.map(([c, n]) => `${c} (${n})`).join(", ")} — stop applying to those companies and pick new targets.`);
  }
  lines.push("- **Apply on the employer's own site** where possible (6.0% interview rate) rather than a job board (3.4%) — Huntr Q3 2026.");
  lines.push("- **Apply in the first week** of a posting; most invites arrive within 2 days of applying.");
  lines.push("");
  lines.push("## Why no interview? (diagnostic — check the ATS report of each pack)");
  lines.push("");
  lines.push("- Ghost / stale posting? Check the posting-freshness gate — live 30+ days is a ghost signal.");
  lines.push("- Knocked out? Work authorisation, location, salary band or minimum years — the fit gate lists the exact reason.");
  lines.push("- Low title / skill match? Title match and evidenced coverage are in the gate.");
  lines.push("- No referral? A referral is the single largest lever in the data — see the proof pack, section 3.");
  lines.push("");
  fs.writeFileSync(path.join(outRoot, "funnel.md"), lines.join("\n"));
}
