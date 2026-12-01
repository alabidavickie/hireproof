// Profile storage for HireProof Web.
// Everything stays in the user's browser (localStorage). There is no
// account, no server, and no upload — that is the privacy promise.
// Export / Import JSON lets a user move their profile between devices.

import type { Profile } from "../engine/types";

export const STORAGE_KEY = "hireproof.profile.v1";

export function emptyProfile(): Profile {
  return {
    identity: {
      name: "",
      title: "Frontend Developer",
      location: "",
      timezone: "",
      email: "",
      phone: "",
    },
    availability: {
      notice_period: "",
      start_date: "",
      work_authorisation: {
        united_states: "",
        requires_sponsorship_now_or_future: "",
      },
    },
    salary: { currency: "USD", expectation: "", note: "" },
    skills: [],
    experience: [
      {
        role: "",
        company: "",
        start: "",
        end: "Present",
        location: "",
        bullets: [""],
      },
    ],
    projects: [
      { name: "", description: "", stack: [], url: "" },
      { name: "", description: "", stack: [], url: "" },
    ],
    evidence_links: { github: "", linkedin: "", portfolio: "", projects: [] },
    standard_answers: {
      preferred_work_mode: "Remote",
      willing_to_work_us_hours: "",
      open_to_relocation: "",
      eligible_to_work_remotely_from_nigeria: "",
    },
  };
}

/**
 * Public-safe demo profile. Based on the HireProof author's own public
 * work, with NO private contact details: no email, no phone, no salary,
 * no work-authorisation answers. Anyone loading it sees exactly the same
 * TODO placeholders a real user would fill in themselves.
 */
export function demoProfile(): Profile {
  const p = emptyProfile();
  p.identity = {
    name: "Abiodun Alabi",
    title: "Frontend Developer",
    location: "Lagos, Nigeria",
    timezone: "Africa/Lagos (WAT, UTC+1)",
    email: "",
    phone: "",
  };
  p.evidence_links.github = "https://github.com/alabidavickie";
  p.experience = [
    {
      role: "Frontend Developer",
      company: "Freelance",
      start: "2024-10",
      end: "Present",
      location: "Lagos, Nigeria (Remote)",
      bullets: [
        "Evaluated AI-generated code and user interfaces for correctness, responsiveness and usability.",
      ],
    },
  ];
  p.projects = [
    {
      name: "RCCG Desire of Nations Church website (client project)",
      description:
        "Client website: Next.js (App Router) + TypeScript + Tailwind, 45 pages. Built the full site for the client.",
      stack: ["Next.js", "TypeScript", "Tailwind CSS", "Vercel"],
      url: "https://github.com/alabidavickie/church-website",
    },
  ];
  p.skills = [
    "JavaScript",
    "HTML",
    "CSS",
    "Responsive Design",
    "UI Evaluation",
    "UX Evaluation",
    "React",
    "TypeScript",
    "Next.js",
    "Tailwind CSS",
    "Accessibility",
    "Git",
    "GitHub",
  ].map((name, i) => ({
    name,
    level: (i < 6 ? "Strong" : "Working") as "Strong" | "Working",
    verified: true,
  }));
  p.standard_answers.eligible_to_work_remotely_from_nigeria =
    "Yes — I am based in Lagos, Nigeria and work remotely.";
  return p;
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProfile();
    const parsed = JSON.parse(raw) as Profile;
    // Merge over empty so older saved profiles still get new fields.
    return { ...emptyProfile(), ...parsed, identity: { ...emptyProfile().identity, ...parsed.identity } };
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Private browsing / quota: the form still works for this session.
  }
}

export function clearProfile(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
