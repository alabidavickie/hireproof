import { useEffect, useMemo, useRef, useState } from "react";
import { SKILL_TAXONOMY } from "./engine/skills";
import { isPlaceholder, type Profile } from "./engine/types";
import { buildPack, zipBlockers, type Pack } from "./lib/pack";
import { clearProfile, demoProfile, emptyProfile, loadProfile, saveProfile } from "./lib/profile";
import { SAMPLE_JD } from "./lib/sample";
import { downloadFile, downloadZip, printResume } from "./lib/download";
import "./styles.css";

const TABS = [
  ["resume", "Resume"],
  ["cover", "Cover Letter"],
  ["qa", "Q&A Answers"],
  ["ats", "ATS Report"],
  ["proof", "Proof Pack"],
] as const;
type Tab = (typeof TABS)[number][0];

const FILE_LABELS: Array<[string, string]> = [
  ["resume.md", "Resume (.md)"],
  ["resume.html", "Resume (.html)"],
  ["resume.txt", "Resume (.txt)"],
  ["cover-letter.md", "Cover letter"],
  ["qa-answers.md", "Q&A answers (.md)"],
  ["qa-answers.json", "Q&A answers (.json)"],
  ["ats-report.md", "ATS report"],
  ["proof-pack.md", "Proof pack"],
  ["job.json", "Job record (.json)"],
];

function field(label: string, value: string, onChange: (v: string) => void, opts?: { placeholder?: string; type?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={opts?.type ?? "text"} value={value} placeholder={opts?.placeholder ?? ""} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export default function App() {
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [jdText, setJdText] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [pack, setPack] = useState<Pack | null>(null);
  const [tab, setTab] = useState<Tab>("resume");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [customSkill, setCustomSkill] = useState("");
  const [zipping, setZipping] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveProfile(profile), [profile]);

  const needsReview = useMemo(() => pack?.needsReview ?? 0, [pack]);

  function update(fn: (p: Profile) => Profile) {
    setProfile((prev) => fn(structuredClone(prev)));
  }

  function loadDemo() {
    setProfile(demoProfile());
    setJdText(SAMPLE_JD);
    setCompany("Meridian Labs");
    setRole("Frontend Engineer");
    setLocation("Remote — United States");
    setNotice("Demo profile loaded — public-safe, no email, phone, salary or work-authorisation details. Fill in your own before sending a real application.");
    setPack(null);
  }

  function exportProfile() {
    downloadFile("hireproof-profile.json", JSON.stringify(profile, null, 2), "application/json");
  }

  function importProfile(file: File) {
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as Profile;
        if (!parsed.identity || !Array.isArray(parsed.skills)) throw new Error("not a HireProof profile");
        setProfile(parsed);
        setNotice("Profile imported.");
      } catch {
        setError("That file is not a valid HireProof profile JSON.");
      }
    });
  }

  function generate() {
    setError("");
    setNotice("");
    if (!profile.identity.name.trim()) {
      setError("Add your name to the profile first — a resume without a name is not a resume.");
      return;
    }
    if (!company.trim() || !role.trim()) {
      setError("Company and Role are required — HireProof will not guess them from a pasted job description. Fill in both fields above (or paste a JD that names them) and try again.");
      return;
    }
    if (jdText.trim().length < 100) {
      setError("Paste the full job description (at least a few sentences) — tailoring needs the real text, not just a title.");
      return;
    }
    try {
      const p = buildPack(profile, jdText, { company, role, location });
      setPack(p);
      setTab("resume");
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } catch (e) {
      setError(`Could not generate the pack: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function downloadAll() {
    if (!pack) return;
    // Gate the ZIP (the sendable artefact) until contact + authorisation
    // are filled. The preview above is never blocked — only the download.
    const missing = zipBlockers(profile, pack.qa);
    if (missing.length > 0) {
      setError(`ZIP download is gated until these are filled in your profile: ${missing.join("; ")}. The preview above is still yours to review — fill them in, then download.`);
      return;
    }
    setZipping(true);
    try {
      await downloadZip(`${pack.id}.zip`, pack.files);
    } finally {
      setZipping(false);
    }
  }

  const selectedSkills = new Set(profile.skills.map((s) => s.name));
  function toggleSkill(name: string) {
    update((p) => {
      if (p.skills.some((s) => s.name === name)) p.skills = p.skills.filter((s) => s.name !== name);
      // A ticked skill is self-reported, NOT verified: it is not counted as
      // a matched skill until it came from an imported profile (verified
      // work). Ticking a box must never let a visitor claim a skill they
      // cannot back up.
      else p.skills.push({ name, level: "Working", verified: false });
      return p;
    });
  }

  const exp = profile.experience[0];

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="logo">✓</span> HireProof
        </div>
        <nav>
          <a href="#how">How it works</a>
          <a href="#app">Build your pack</a>
          <a href="#privacy">Privacy</a>
        </nav>
      </header>

      <main>
        {/* ---------- Landing ---------- */}
        <section className="hero">
          <p className="eyebrow">Free · No signup · No server · Your data never leaves your browser</p>
          <h1>Prove it, don&rsquo;t just claim it.</h1>
          <p className="lede">
            HireProof turns a job description into a full application pack — a tailored resume, a cover
            letter, answers to screening questions, and a <strong>proof-of-work pack</strong>: a demo to
            build for that exact job, a site audit, and an outreach draft. Recruiters see hundreds of
            tailored resumes. They remember the one with proof.
          </p>
          <div className="cta-row">
            <a className="btn primary" href="#app">Build your first pack — free</a>
            <button
              className="btn"
              onClick={() => {
                loadDemo();
                document.getElementById("app")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Try the demo profile + sample job
            </button>
          </div>
          <p className="guarantee">
            Honest note: no tool can guarantee an interview — employers decide. HireProof shows a
            Low / Medium / High interview-likelihood <em>band</em> with reasons, never a percentage
            promise. What it does is maximise your honest chance.
          </p>
          <div className="steps" id="how">
            <div className="step"><span>1</span><h3>Fill your profile once</h3><p>Name, skills, experience, projects — saved only in your browser. Nothing is uploaded.</p></div>
            <div className="step"><span>2</span><h3>Paste a job description</h3><p>The engine scans it for required and nice-to-have skills, and matches them against your verified profile only. Nothing is invented.</p></div>
            <div className="step"><span>3</span><h3>Get your pack</h3><p>Resume, cover letter, Q&amp;A answers, ATS report and proof pack — download as a ZIP and send it after you review it.</p></div>
          </div>
          <div className="compare">
            <h2>Why proof beats text tailoring</h2>
            <table>
              <thead><tr><th></th><th>Text-only tailors</th><th>HireProof</th></tr></thead>
              <tbody>
                <tr><td>Tailored resume + cover letter</td><td>Yes</td><td>Yes</td></tr>
                <tr><td>Screening-question answers</td><td>Sometimes</td><td>Yes — 24, from your profile</td></tr>
                <tr><td>Fit gate (hard-stop eligibility) + honest scores</td><td>Sometimes</td><td>Yes — work auth, location, salary, seniority, freshness, with reasons</td></tr>
                <tr><td>Job-specific proof of work</td><td>No</td><td>Yes — demo plan, site audit, outreach draft</td></tr>
                <tr><td>Account / upload your CV to a server</td><td>Usually</td><td>No — free, no signup, local only</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* ---------- App ---------- */}
        <section className="app" id="app">
          <h2>Build your pack</h2>
          <p className="app-sub">
            Your profile is saved automatically in this browser only. Use <strong>Export profile</strong> to
            keep a copy, <strong>Import</strong> to bring it back on another device.
          </p>
          {error && <p className="alert error" role="alert">{error}</p>}
          {notice && <p className="alert ok">{notice}</p>}

          <div className="grid">
            {/* Profile */}
            <div className="card">
              <h3>1 · Your profile</h3>
              <div className="toolbar">
                <button className="btn small" onClick={loadDemo}>Load demo profile</button>
                <button className="btn small" onClick={exportProfile}>Export profile</button>
                <label className="btn small file-btn">
                  Import profile
                  <input type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importProfile(f); e.target.value = ""; }} />
                </label>
                <button className="btn small danger" onClick={() => { clearProfile(); setProfile(emptyProfile()); setPack(null); }}>Clear</button>
              </div>
              <div className="form-grid">
                {field("Full name *", profile.identity.name, (v) => update((p) => { p.identity.name = v; return p; }))}
                {field("Title", profile.identity.title, (v) => update((p) => { p.identity.title = v; return p; }))}
                {field("Location", profile.identity.location, (v) => update((p) => { p.identity.location = v; return p; }), { placeholder: "e.g. Lagos, Nigeria" })}
                {field("Timezone", profile.identity.timezone, (v) => update((p) => { p.identity.timezone = v; return p; }), { placeholder: "e.g. Africa/Lagos (WAT, UTC+1)" })}
                {field("Email", profile.identity.email, (v) => update((p) => { p.identity.email = v; return p; }), { type: "email" })}
                {field("Phone", profile.identity.phone, (v) => update((p) => { p.identity.phone = v; return p; }), { type: "tel" })}
                {field("GitHub", profile.evidence_links.github, (v) => update((p) => { p.evidence_links.github = v; return p; }), { placeholder: "https://github.com/…" })}
                {field("LinkedIn", profile.evidence_links.linkedin, (v) => update((p) => { p.evidence_links.linkedin = v; return p; }), { placeholder: "https://www.linkedin.com/in/…" })}
                {field("Portfolio", profile.evidence_links.portfolio, (v) => update((p) => { p.evidence_links.portfolio = v; return p; }), { placeholder: "https://…" })}
                {field("Salary expectation (USD)", profile.salary.expectation, (v) => update((p) => { p.salary.expectation = v; return p; }), { placeholder: "e.g. $70,000 – $90,000, or Open" })}
                {field("Start date", profile.availability.start_date, (v) => update((p) => { p.availability.start_date = v; return p; }), { placeholder: "e.g. Immediately" })}
                {field("Notice period", profile.availability.notice_period, (v) => update((p) => { p.availability.notice_period = v; return p; }), { placeholder: "e.g. 2 weeks" })}
              </div>

              <h4>Work authorisation — answer truthfully</h4>
              <div className="form-grid">
                {field("Authorised to work in the US?", profile.availability.work_authorisation.united_states ?? "", (v) => update((p) => { p.availability.work_authorisation.united_states = v; return p; }), { placeholder: "e.g. Not authorised; applying for remote roles" })}
                <label className="field">
                  <span>Will you need visa sponsorship, now or in the future?</span>
                  <select
                    value={profile.availability.work_authorisation.requires_sponsorship_now_or_future ?? ""}
                    onChange={(e) => update((p) => { p.availability.work_authorisation.requires_sponsorship_now_or_future = e.target.value; return p; })}
                  >
                    <option value="">— choose —</option>
                    <option value="No">No</option>
                    <option value="Yes">Yes</option>
                    <option value="Not sure">Not sure</option>
                  </select>
                </label>
                {field("Can you overlap US business hours?", profile.standard_answers.willing_to_work_us_hours ?? "", (v) => update((p) => { p.standard_answers.willing_to_work_us_hours = v; return p; }), { placeholder: "e.g. Yes, 4 hours overlap with US Eastern" })}
                {field("Open to relocation?", profile.standard_answers.open_to_relocation ?? "", (v) => update((p) => { p.standard_answers.open_to_relocation = v; return p; }), { placeholder: "Yes / No" })}
              </div>

              <h4>Skills — tick only what you can actually back up</h4>
              <div className="skills">
                {SKILL_TAXONOMY.map((s) => (
                  <label key={s} className={selectedSkills.has(s) ? "chip on" : "chip"}>
                    <input type="checkbox" checked={selectedSkills.has(s)} onChange={() => toggleSkill(s)} />
                    {s}
                  </label>
                ))}
              </div>
              <div className="custom-skill">
                <input value={customSkill} placeholder="Add a custom skill" onChange={(e) => setCustomSkill(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && customSkill.trim()) { toggleSkill(customSkill.trim()); setCustomSkill(""); } }} />
                <button className="btn small" onClick={() => { if (customSkill.trim()) { toggleSkill(customSkill.trim()); setCustomSkill(""); } }}>Add</button>
              </div>
              {profile.skills.length > 0 && (
                <p className="muted">
                  Selected: {profile.skills.map((s) => `${s.name} (${s.level}${s.verified ? "" : ", self-reported — unverified"})`).join(", ")}
                </p>
              )}
              <p className="muted">
                Skills you tick here are self-reported and unverified — they are not counted as matched skills.
                Skills from the demo profile or an imported profile JSON count as verified.
              </p>

              <h4>Experience — your current / most recent role</h4>
              {exp && (
                <div className="form-grid">
                  {field("Role", exp.role, (v) => update((p) => { p.experience[0].role = v; return p; }))}
                  {field("Company", exp.company, (v) => update((p) => { p.experience[0].company = v; return p; }))}
                  {field("Start (YYYY-MM)", exp.start, (v) => update((p) => { p.experience[0].start = v; return p; }))}
                  {field("End", exp.end, (v) => update((p) => { p.experience[0].end = v; return p; }))}
                  {field("Location", exp.location, (v) => update((p) => { p.experience[0].location = v; return p; }))}
                </div>
              )}
              <label className="field">
                <span>What you did — one achievement per line, real outcomes only</span>
                <textarea
                  rows={4}
                  value={exp?.bullets.join("\n") ?? ""}
                  onChange={(e) => update((p) => { p.experience[0].bullets = e.target.value.split("\n"); return p; })}
                  placeholder={"Evaluated AI-generated UIs for correctness and usability.\nShipped a 45-page client website in Next.js and TypeScript."}
                />
              </label>

              <h4>Projects — 2–3 real ones, with links</h4>
              {profile.projects.map((proj, i) => (
                <div className="project" key={i}>
                  <div className="form-grid">
                    {field(`Project ${i + 1} name`, proj.name, (v) => update((p) => { p.projects[i].name = v; return p; }))}
                    {field(`Project ${i + 1} link`, proj.url, (v) => update((p) => { p.projects[i].url = v; return p; }), { placeholder: "https://github.com/… or live site" })}
                  </div>
                  {field(`Project ${i + 1} stack (comma-separated)`, proj.stack.join(", "), (v) => update((p) => { p.projects[i].stack = v.split(",").map((s) => s.trim()).filter(Boolean); return p; }))}
                  <label className="field">
                    <span>Project {i + 1} description — what it does, what you built</span>
                    <textarea rows={2} value={proj.description} onChange={(e) => update((p) => { p.projects[i].description = e.target.value; return p; })} />
                  </label>
                </div>
              ))}
            </div>

            {/* JD */}
            <div className="card">
              <h3>2 · The job</h3>
              <div className="toolbar">
                <button className="btn small" onClick={() => { setJdText(SAMPLE_JD); setCompany("Meridian Labs"); setRole("Frontend Engineer"); setLocation("Remote — United States"); }}>Try a sample JD</button>
              </div>
              <div className="form-grid">
                {field("Company *", company, setCompany)}
                {field("Role *", role, setRole)}
                {field("Location", location, setLocation)}
              </div>
              <label className="field">
                <span>Paste the full job description *</span>
                <textarea rows={18} value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder="Paste the whole posting — requirements, nice-to-haves, what you'll do. The engine only uses this text." />
              </label>
              <button className="btn primary big" onClick={generate}>Generate my pack →</button>
              <p className="muted">Runs entirely in this tab. Nothing is sent anywhere.</p>
            </div>
          </div>

          {/* Results */}
          {pack && (
            <div className="results" ref={resultsRef}>
              <h3>3 · Your pack — {pack.role} at {pack.company}</h3>
              {needsReview > 0 && (
                <p className="alert warn">
                  {needsReview} of {pack.qa.length} screening answers still need review (email, phone, salary,
                  work authorisation, …). The pack is written, but it is <strong>not ready to send</strong> until
                  those are filled in your profile. Missing answers show as TODO — nothing is invented for you.
                </p>
              )}
              <div className="scores">
                <div className={`score band-${pack.scores.band.toLowerCase()}`}><span>Verdict</span><strong>{pack.scores.gate.verdict}</strong><small>{pack.scores.gate.verdictReason}</small></div>
                <div className={`score band-${pack.scores.band.toLowerCase()}`}><span>Interview likelihood</span><strong>{pack.scores.band}</strong><small>a band, not a percentage — and not a guarantee</small></div>
                <div className="score"><span>Title match</span><strong>{pack.scores.gate.titleMatch ? "Yes" : "No"}</strong></div>
                <div className="score"><span>Evidenced-skill coverage</span><strong>{pack.scores.evidencedCoverage === null ? "Not scorable" : `${pack.scores.evidencedCoverage}%`}</strong></div>
              </div>
              <p className="muted">HireProof internal keyword estimate: {pack.scores.atsKeywordScore === null ? "not scorable" : `${pack.scores.atsKeywordScore}/100`} · 6-second scan (computed): {pack.scores.scanScore}/100 · Internal fit estimate: {pack.scores.fitScore}/100. None of these is an employer&apos;s ATS score — no major ATS publishes one.</p>
              <ul className="reasons">{pack.scores.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
              <p><strong>Matched:</strong> {pack.tailored.matchedSkills.join(", ") || "none"}</p>
              <p><strong>Gaps — not on the resume:</strong> {pack.tailored.gapSkills.join(", ") || "none"}</p>

              <div className="toolbar">
                <button className="btn primary" onClick={downloadAll} disabled={zipping}>{zipping ? "Zipping…" : "Download all as ZIP"}</button>
                <button className="btn" onClick={() => printResume(pack.files["resume.html"])}>Print resume to PDF</button>
              </div>

              <div className="tabs" role="tablist">
                {TABS.map(([id, label]) => (
                  <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>
                ))}
              </div>

              {tab === "resume" && (
                <div>
                  <div className="toolbar">
                    <button className="btn small" onClick={() => downloadFile("resume.md", pack.files["resume.md"], "text/markdown")}>Download .md</button>
                    <button className="btn small" onClick={() => downloadFile("resume.html", pack.files["resume.html"], "text/html")}>Download .html</button>
                    <button className="btn small" onClick={() => downloadFile("resume.txt", pack.files["resume.txt"])}>Download .txt</button>
                    <button className="btn small" onClick={() => printResume(pack.files["resume.html"])}>Print to PDF</button>
                  </div>
                  <iframe title="Resume preview" className="resume-preview" srcDoc={pack.files["resume.html"]} sandbox="" />
                  <details><summary>View resume as Markdown</summary><pre>{pack.files["resume.md"]}</pre></details>
                </div>
              )}
              {tab === "cover" && (
                <div>
                  <div className="toolbar"><button className="btn small" onClick={() => downloadFile("cover-letter.md", pack.files["cover-letter.md"], "text/markdown")}>Download cover letter</button></div>
                  <pre>{pack.files["cover-letter.md"]}</pre>
                </div>
              )}
              {tab === "qa" && (
                <div>
                  <div className="toolbar"><button className="btn small" onClick={() => downloadFile("qa-answers.md", pack.files["qa-answers.md"], "text/markdown")}>Download Q&amp;A (.md)</button></div>
                  {pack.qa.map((q, i) => (
                    <div key={i} className={q.needs_review ? "qa review" : "qa"}>
                      <strong>{q.question}</strong>
                      <p>{q.answer}</p>
                      <small>Source: {q.source} · {q.needs_review ? "NEEDS REVIEW" : q.confidence}</small>
                    </div>
                  ))}
                </div>
              )}
              {tab === "ats" && (
                <div>
                  <div className="toolbar"><button className="btn small" onClick={() => downloadFile("ats-report.md", pack.files["ats-report.md"], "text/markdown")}>Download ATS report</button></div>
                  <pre>{pack.files["ats-report.md"]}</pre>
                </div>
              )}
              {tab === "proof" && (
                <div>
                  <div className="toolbar"><button className="btn small" onClick={() => downloadFile("proof-pack.md", pack.files["proof-pack.md"], "text/markdown")}>Download proof pack</button></div>
                  <p className="muted">The proof pack is a plan, not the proof itself — build the demo (2–3 hours) and do the site audit (30–45 minutes) before you send the application. That work is what makes HireProof different.</p>
                  <pre>{pack.files["proof-pack.md"]}</pre>
                </div>
              )}

              <h4>All files</h4>
              <ul className="file-list">
                {FILE_LABELS.map(([name, label]) => (
                  <li key={name}>
                    {label} <button className="link-btn" onClick={() => downloadFile(name, pack.files[name])}>Download</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="privacy" id="privacy">
          <h2>Privacy, plainly</h2>
          <p>
            There is no account, no database, and no server receiving your profile. Everything you type is
            stored in your browser&rsquo;s localStorage on your own device, and the generator runs in this
            page. Export your profile JSON to back it up; clear it any time with the Clear button. If you
            close the tab, your profile is still here on this device — and nowhere else.
          </p>
          <p>
            What HireProof does <em>not</em> do: it does not submit applications for you, it does not contact
            employers, and it does not use an AI model — matching is deterministic, from your profile and the
            job description only. A skill you do not have is reported as a gap, never added to your resume.
          </p>
        </section>
      </main>

      <footer>
        <p>HireProof — free, no signup, runs in your browser. No interview is guaranteed; this tool exists to maximise your honest chance of one.</p>
        <p>Built by Abiodun Alabi. Engine: HireProof v1 (deterministic, no LLM, no API key).</p>
      </footer>
    </div>
  );
}
