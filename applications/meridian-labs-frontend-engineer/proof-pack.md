# Proof-of-Work Pack — Frontend Engineer at Meridian Labs

**HireProof verdict: Apply with proof — not send-ready** — Fix before sending: email (TODO); phone (TODO); work authorisation (TODO); salary expectation (TODO); start date (TODO); notice period (TODO); 15 screening answer(s) need review.

> Built by HireProof v2. This pack is the application: the resume says what you have done, this shows what you can do for _this_ company. Nothing in it invents experience — and nothing in it is built yet. The demo is work you build now, the audit is work you do now. Do not send the outreach draft until both exist, with real links.

## 1. The demo to build (2–3 hours, matched to the JD's top 3 requirements)

Top requirements from the job description: React, TypeScript, Next.js.

### React — Interactive React demo — the JD's core UI, rebuilt in miniature
- src/App.tsx — the main screen, one feature end-to-end, no dead buttons
- src/components/ — one component per JD feature, props typed, no `any`
- src/hooks/ — the data/state logic, separated from the UI
- README in the demo repo — what it does, how to run it, what you would add next

### TypeScript — TypeScript demo — strict types as the proof
- tsconfig.json with strict: true — no `any`, no ts-ignore
- src/types.ts — the domain model, typed end-to-end from API to UI
- One intentionally tricky edge case handled and tested

### Next.js — Next.js App Router demo — the JD's core page, server + client done right
- app/page.tsx — server component for data, client component only where interaction needs it
- app/api/ — one route handler, with loading + error states
- components/ — accessible form/table/card, keyboard-navigable
- README — Lighthouse scores before/after, and what you measured

**Closing the gap:** the JD also asks for Web Performance, GraphQL, REST APIs, Playwright, Cypress and 6 more (full list in ats-report.md), which is not in the profile. Pick the most important one and make it the demo's second feature — then say so honestly in the outreach draft ("I built X to close that gap"). Do not list it on the resume.

**Ship it:** public GitHub repo + live link (Vercel/Netlify). Put both links at the top of the outreach draft and in the resume's Projects section once the demo exists — not before.

## 2. Public-site audit — your UI/UX evaluation, applied to this company

Do this on the public website of Meridian Labs (30–45 minutes), focusing on the patient booking / scheduling flow and the clinic / patient-facing pages — the actual product surface this role works on. Then attach the 1-page findings to the application.

### Performance
- [ ] Largest Contentful Paint and Cumulative Layout Shift on the homepage and one key page (record the numbers + tool used)
- [ ] Largest images: format, size, lazy-loading — one concrete fix with the saving
- [ ] Mobile load on a slow connection: what blocks first paint?

### Accessibility
- [ ] Keyboard-only: can you reach and use the main call-to-action without a mouse?
- [ ] Contrast of body text and buttons (note the ratio, not just 'looks fine')
- [ ] Images: alt text present and meaningful? Forms: labels and error messages announced?
- [ ] Reduced-motion and focus-visible states present?

### UX / usability
- [ ] On mobile (360px): is anything cut off, overlapping, or unreachable?
- [ ] The main journey (the patient booking / scheduling flow; the clinic / patient-facing pages): how many steps, where do people drop off?
- [ ] One confusing label, error message or dead end — with a suggested fix
- [ ] Three findings maximum in the final note: finding, evidence (screenshot), suggested fix

**Rule:** findings must be checkable by the hiring manager in 2 minutes. No vague praise, no invented numbers.

## 3. Referral first — before you Apply (the highest-leverage step)

Referrals reach interview about 40% of the time vs about 3% for cold applications (Ashby, 38m applications) — roughly 13×. A referral is worth more than any resume change. Do this before you press Apply:

- [ ] Search LinkedIn for 1st-degree contacts at Meridian Labs — especially anyone on the same team / function as this role.
- [ ] Then 2nd-degree contacts, alumni from your school / past work, and ex-colleagues who moved there.
- [ ] If you find one, send the intro request below instead of applying cold. If you find nobody, apply on the employer's own careers page (not a job board) and use section 4.

### Draft intro request (send on LinkedIn — personalise the bracketed parts)

> Hi [name] — I'm Abiodun Alabi, a Frontend Developer based in Lagos, Nigeria. I saw the Frontend Engineer opening at Meridian Labs and I'm applying. [One sentence: how you know them / what connects you.] Would you be open to a 15-minute chat about the team, and — if it seems like a fit — referring me? Happy to send my resume and a short demo first. Thank you — Abiodun

## 4. Hiring-manager outreach draft (send ONLY after the demo + audit exist)

> Subject: Frontend Engineer — a working demo + a 1-page audit of your site
>
> Hi — I'm Abiodun Alabi, a Frontend Developer based in Lagos, Nigeria. I applied for the Frontend Engineer role at Meridian Labs.
>
> Rather than only describing my fit, I plan to build two things for this application (nothing is built yet — add the real links here once they exist):
> 1. A small working demo of React
> 2. A 1-page audit of your public site (performance, accessibility, UX)
> My recent work includes RCCG Desire of Nations Church website (client project).
>
> Happy to walk through either in 15 minutes. Thank you for your time — Abiodun

## 5. Follow-up plan (max 2 touches, then close)

Half of interview invites arrive within 2 days, and most non-interviewed candidates are archived within 9 days — so the window is short. Two touches maximum, then close the lead and move on.

### Day 7 — follow-up email (only if you have heard nothing)

> Subject: Following up — Frontend Engineer application
>
> Hi — I'm Abiodun Alabi, I applied for the Frontend Engineer role at Meridian Labs a week ago. [If the demo/audit are built, link them here — one line.] Is there anything else I can share that would help your review? Thank you — Abiodun

### Day 14 — final touch, then close

> Subject: Closing the loop — Frontend Engineer
>
> Hi — just closing the loop on my application for the Frontend Engineer role. If the timing isn't right, I'd welcome being considered for a future opening. Thank you for your time — Abiodun

After Day 14: mark the application Closed in the tracker and move on. Do not send a third message.

---
_HireProof v2 — proof beats adjectives. No interview is guaranteed; this pack exists to maximise the honest chance of one._