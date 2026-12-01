// HireProof v2 — proof-of-work pack generator.
// This is the differentiator vs text-only tailors. A proof pack does not
// claim experience. It SHOWS work, in four parts:
//   (a) a 2–3 hour demo to build, matched to the JD's top 3 requirements;
//   (b) a public-site audit checklist for that company — job/company
//       specific, never byte-identical across packs;
//   (c) a REFERRAL finder — the primary CTA before Apply (research fix 2:
//       referred candidates reach interview ~40% vs ~3% cold, Ashby);
//   (d) a hiring-manager outreach draft + a Day-7 / Day-14 follow-up plan
//       (max 2 touches, then close).
//
// v2 honesty rules (audit D5): NOTHING in this pack is built yet, and the
// pack says so. The outreach draft is conditional ("I plan to build…"),
// there are no placeholder links, and demo templates are refused for
// non-demoable requirements (Agile, mentoring, communication…).
// For an undisclosed employer there is no public site to audit — the pack
// says so instead of inventing one.

import type { Profile, Scores, TailoredResult } from "./types";

/** Requirements that cannot be demoed — show them another way. */
const NON_DEMOABLE = new Set([
  "Agile", "Scrum", "Communication", "Mentoring", "Leadership", "Teamwork",
  "Problem Solving", "Collaboration", "Time Management",
]);

const DEMO_TEMPLATES: Record<string, { title: string; outline: string[] }> = {
  React: {
    title: "Interactive React demo — the JD's core UI, rebuilt in miniature",
    outline: [
      "src/App.tsx — the main screen, one feature end-to-end, no dead buttons",
      "src/components/ — one component per JD feature, props typed, no `any`",
      "src/hooks/ — the data/state logic, separated from the UI",
      "README in the demo repo — what it does, how to run it, what you would add next",
    ],
  },
  "Next.js": {
    title: "Next.js App Router demo — the JD's core page, server + client done right",
    outline: [
      "app/page.tsx — server component for data, client component only where interaction needs it",
      "app/api/ — one route handler, with loading + error states",
      "components/ — accessible form/table/card, keyboard-navigable",
      "README — Lighthouse scores before/after, and what you measured",
    ],
  },
  TypeScript: {
    title: "TypeScript demo — strict types as the proof",
    outline: [
      "tsconfig.json with strict: true — no `any`, no ts-ignore",
      "src/types.ts — the domain model, typed end-to-end from API to UI",
      "One intentionally tricky edge case handled and tested",
    ],
  },
  "Tailwind CSS": {
    title: "Tailwind demo — the JD's layout, responsive and accessible",
    outline: [
      "Mobile-first layout: 360px, 768px, 1280px — screenshot all three",
      "Design tokens in tailwind.config — spacing, colour, type scale",
      "Focus states, contrast, and reduced-motion support included",
    ],
  },
  Accessibility: {
    title: "Accessibility demo — a WCAG pass on the JD's core flow",
    outline: [
      "Keyboard-only walkthrough of the demo, filmed or screenshotted",
      "Screen-reader pass (NVDA/VoiceOver) on the main flow",
      "Contrast, focus order, labels and error announcements fixed and listed",
    ],
  },
  "Performance Optimisation": {
    title: "Performance demo — measure, fix, show the numbers",
    outline: [
      "Lighthouse / WebPageTest before + after on the demo page",
      "One image, one bundle, one render fix — each with its measured gain",
      "No claimed numbers without a screenshot of the measurement",
    ],
  },
  Java: {
    title: "Java demo — a small service, built and tested",
    outline: [
      "One REST endpoint end-to-end: request validation, service logic, tests",
      "Unit tests with JUnit — one happy path, one edge case, one failure case",
      "README — how to run it, what the API returns, what you would add next",
    ],
  },
  "Spring Boot": {
    title: "Spring Boot demo — a small API, built and tested",
    outline: [
      "One REST controller + service + repository, end-to-end",
      "Validation and error responses that a client can actually use",
      "Tests with JUnit/MockMvc; README with run instructions",
    ],
  },
  Vue: {
    title: "Vue demo — the JD's core UI, rebuilt in miniature",
    outline: [
      "src/App.vue — the main screen, one feature end-to-end, no dead buttons",
      "src/components/ — one component per JD feature, props typed",
      "Composables for the data/state logic, separated from the UI",
      "README — what it does, how to run it, what you would add next",
    ],
  },
  Python: {
    title: "Python demo — a small script or API, built and tested",
    outline: [
      "One working feature end-to-end, with a clear entry point",
      "Tests for the happy path and one edge case",
      "README — how to run it, what it does, what you would add next",
    ],
  },
  FastAPI: {
    title: "FastAPI demo — a small typed API, built and tested",
    outline: [
      "One Pydantic model + one router, end-to-end with validation",
      "Auto-generated docs (OpenAPI) working out of the box",
      "Tests with pytest; README with run instructions",
    ],
  },
  ".NET": {
    title: ".NET demo — a small API, built and tested",
    outline: [
      "One minimal API endpoint end-to-end: validation, service logic, tests",
      "xUnit tests: one happy path, one edge case, one failure case",
      "README — how to run it, what the API returns, what you would add next",
    ],
  },
};

function demoFor(requirement: string): { title: string; outline: string[] } | null {
  if (NON_DEMOABLE.has(requirement)) return null;
  return (
    DEMO_TEMPLATES[requirement] ?? {
      title: `Demo plan for "${requirement}" — to build`,
      outline: [
        "One real feature, working end-to-end — not a mockup",
        "README: what it does, how to run it, what you would add next",
        "Add the live demo + repo links to the outreach draft once they exist",
      ],
    }
  );
}

/** Domain surfaces named in the JD, so the audit is about THIS company. */
const DOMAIN_SURFACES: Array<[RegExp, string]> = [
  [/booking|appointment|scheduling/i, "the patient booking / scheduling flow"],
  [/clinic|healthcare|health care|patient/i, "the clinic / patient-facing pages"],
  [/cancer|screening|imaging|dicom/i, "the cancer-screening imaging experience"],
  [/education|learning|student|teacher|educator|classroom/i, "the learning tools for educators and students"],
  [/bank|finance|payment|fintech/i, "the payments / account flow"],
  [/shop|e-?commerce|checkout|store/i, "the shopping / checkout flow"],
  [/recruit|job board/i, "the job search / application flow"],
  [/travel|hotel|flight/i, "the booking flow"],
  [/food|restaurant|delivery/i, "the ordering flow"],
];

function domainSurfaces(job: TailoredResult["job"]): string[] {
  const found: string[] = [];
  for (const [re, label] of DOMAIN_SURFACES) {
    if (re.test(job.raw) && !found.includes(label)) found.push(label);
  }
  return found.slice(0, 3);
}

export function proofPack(p: Profile, t: TailoredResult, s?: Scores): string {
  const top3 = t.job.requiredSkills.slice(0, 3);
  const gaps = t.gapSkills;
  const lines: string[] = [];
  lines.push(`# Proof-of-Work Pack — ${t.job.role} at ${t.job.company}`);
  lines.push("");
  if (s) {
    lines.push(`**HireProof verdict: ${s.gate.verdict}** — ${s.gate.verdictReason}`);
    lines.push("");
  }
  lines.push(`> Built by HireProof v2. This pack is the application: the resume says what you have done, this shows what you can do for _this_ company. Nothing in it invents experience — and nothing in it is built yet. The demo is work you build now, the audit is work you do now. Do not send the outreach draft until both exist, with real links.`);
  lines.push("");
  lines.push("## 1. The demo to build (2–3 hours, matched to the JD's top 3 requirements)");
  lines.push("");
  lines.push(`Top requirements from the job description: ${top3.join(", ") || "see the job description"}.`);
  lines.push("");
  const demoable = top3.filter((r) => demoFor(r) !== null);
  const nonDemoable = top3.filter((r) => demoFor(r) === null);
  for (const req of demoable.length ? demoable : ["React"]) {
    const d = demoFor(req)!;
    lines.push(`### ${req} — ${d.title}`);
    for (const o of d.outline) lines.push(`- ${o}`);
    lines.push("");
  }
  for (const req of nonDemoable) {
    lines.push(`**${req} is not demoable** — it is a way of working, not a thing you build. Show it in the audit and the outreach instead (e.g. how you ran the work), never as a demo.`);
    lines.push("");
  }
  if (gaps.length) {
    lines.push(`**Closing the gap:** the JD also asks for ${gaps.slice(0, 5).join(", ")}${gaps.length > 5 ? ` and ${gaps.length - 5} more (full list in ats-report.md)` : ""}, which is not in the profile. Pick the most important one and make it the demo's second feature — then say so honestly in the outreach draft ("I built X to close that gap"). Do not list it on the resume.`);
    lines.push("");
  }
  lines.push("**Ship it:** public GitHub repo + live link (Vercel/Netlify). Put both links at the top of the outreach draft and in the resume's Projects section once the demo exists — not before.");
  lines.push("");
  lines.push("## 2. Public-site audit — your UI/UX evaluation, applied to this company");
  lines.push("");
  if (t.job.isUndisclosed) {
    lines.push(`**Skip the audit for now:** the employer is undisclosed ("${t.job.company}"), so there is no public website to audit. Do not invent one. Do the audit only once the employer is named, on their real public site.`);
    lines.push("");
  } else {
    const surfaces = domainSurfaces(t.job);
    lines.push(
      surfaces.length
        ? `Do this on the public website of ${t.job.company} (30–45 minutes), focusing on ${surfaces.join(" and ")} — the actual product surface this role works on. Then attach the 1-page findings to the application.`
        : `Do this on the public website of ${t.job.company} (30–45 minutes): start on the homepage, then follow the main user journey (sign up / apply / buy / contact) — name the exact pages you audited before sending. Then attach the 1-page findings to the application.`,
    );
    lines.push("");
    lines.push("### Performance");
    lines.push("- [ ] Largest Contentful Paint and Cumulative Layout Shift on the homepage and one key page (record the numbers + tool used)");
    lines.push("- [ ] Largest images: format, size, lazy-loading — one concrete fix with the saving");
    lines.push("- [ ] Mobile load on a slow connection: what blocks first paint?");
    lines.push("");
    lines.push("### Accessibility");
    lines.push("- [ ] Keyboard-only: can you reach and use the main call-to-action without a mouse?");
    lines.push("- [ ] Contrast of body text and buttons (note the ratio, not just 'looks fine')");
    lines.push("- [ ] Images: alt text present and meaningful? Forms: labels and error messages announced?");
    lines.push("- [ ] Reduced-motion and focus-visible states present?");
    lines.push("");
    lines.push("### UX / usability");
    lines.push("- [ ] On mobile (360px): is anything cut off, overlapping, or unreachable?");
    if (surfaces.length) lines.push(`- [ ] The main journey (${surfaces.join("; ")}): how many steps, where do people drop off?`);
    else lines.push("- [ ] The main user journey (sign up / apply / buy / contact): how many steps, where do people drop off?");
    lines.push("- [ ] One confusing label, error message or dead end — with a suggested fix");
    lines.push("- [ ] Three findings maximum in the final note: finding, evidence (screenshot), suggested fix");
    lines.push("");
    lines.push("**Rule:** findings must be checkable by the hiring manager in 2 minutes. No vague praise, no invented numbers.");
    lines.push("");
  }
  lines.push("## 3. Referral first — before you Apply (the highest-leverage step)");
  lines.push("");
  lines.push("Referrals reach interview about 40% of the time vs about 3% for cold applications (Ashby, 38m applications) — roughly 13×. A referral is worth more than any resume change. Do this before you press Apply:");
  lines.push("");
  lines.push("- [ ] Search LinkedIn for 1st-degree contacts at " + t.job.company + " — especially anyone on the same team / function as this role.");
  lines.push("- [ ] Then 2nd-degree contacts, alumni from your school / past work, and ex-colleagues who moved there.");
  lines.push("- [ ] If you find one, send the intro request below instead of applying cold. If you find nobody, apply on the employer's own careers page (not a job board) and use section 4.");
  lines.push("");
  lines.push("### Draft intro request (send on LinkedIn — personalise the bracketed parts)");
  lines.push("");
  lines.push(`> Hi [name] — I'm ${p.identity.name}, a ${p.identity.title} based in ${p.identity.location}. I saw the ${t.job.role} opening at ${t.job.company} and I'm applying. [One sentence: how you know them / what connects you.] Would you be open to a 15-minute chat about the team, and — if it seems like a fit — referring me? Happy to send my resume and a short demo first. Thank you — ${p.identity.name.split(" ")[0]}`);
  lines.push("");
  lines.push("## 4. Hiring-manager outreach draft (send ONLY after the demo + audit exist)");
  lines.push("");
  const proj = t.chosenProjects[0];
  lines.push(`> Subject: ${t.job.role} — a working demo + a 1-page audit of your site`);
  lines.push(`>`);
  lines.push(`> Hi — I'm ${p.identity.name}, a ${p.identity.title} based in ${p.identity.location}. I applied for the ${t.job.role} role at ${t.job.company}.`);
  lines.push(`>`);
  lines.push(`> Rather than only describing my fit, I plan to build two things for this application (nothing is built yet — add the real links here once they exist):`);
  lines.push(`> 1. A small working demo of ${demoable[0] ?? "your core frontend"}`);
  if (!t.job.isUndisclosed) lines.push(`> 2. A 1-page audit of your public site (performance, accessibility, UX)`);
  lines.push(`>${proj ? ` My recent work includes ${proj.name}.` : ""}`);
  lines.push(`>`);
  lines.push(`> Happy to walk through either in 15 minutes. Thank you for your time — ${p.identity.name.split(" ")[0]}`);
  lines.push("");
  lines.push("## 5. Follow-up plan (max 2 touches, then close)");
  lines.push("");
  lines.push("Half of interview invites arrive within 2 days, and most non-interviewed candidates are archived within 9 days — so the window is short. Two touches maximum, then close the lead and move on.");
  lines.push("");
  lines.push("### Day 7 — follow-up email (only if you have heard nothing)");
  lines.push("");
  lines.push(`> Subject: Following up — ${t.job.role} application`);
  lines.push(`>`);
  lines.push(`> Hi — I'm ${p.identity.name}, I applied for the ${t.job.role} role at ${t.job.company} a week ago. [If the demo/audit are built, link them here — one line.] Is there anything else I can share that would help your review? Thank you — ${p.identity.name.split(" ")[0]}`);
  lines.push("");
  lines.push("### Day 14 — final touch, then close");
  lines.push("");
  lines.push(`> Subject: Closing the loop — ${t.job.role}`);
  lines.push(`>`);
  lines.push(`> Hi — just closing the loop on my application for the ${t.job.role} role. If the timing isn't right, I'd welcome being considered for a future opening. Thank you for your time — ${p.identity.name.split(" ")[0]}`);
  lines.push("");
  lines.push("After Day 14: mark the application Closed in the tracker and move on. Do not send a third message.");
  lines.push("");
  lines.push("---");
  lines.push("_HireProof v2 — proof beats adjectives. No interview is guaranteed; this pack exists to maximise the honest chance of one._");
  return lines.join("\n");
}
