// HireProof v2 — skill taxonomy.
// The JD parser only ever "recognises" a skill if it is in this list AND
// appears in the job description text. The tailor then checks it against
// the profile vault. A skill in the JD that is not in the profile is a gap —
// it is reported, never added to the resume.
//
// Methodologies are NOT skills: "Agile" and "Scrum" were removed in v2.
// They are ways of working, not things you demo or score — counting them
// as skills on par with React inflated coverage and produced nonsense like
// "a demo of Agile" in the proof pack.

export const SKILL_TAXONOMY: string[] = [
  // Frontend core
  "React", "TypeScript", "JavaScript", "HTML", "CSS", "Next.js", "Vue", "Angular",
  "Svelte", "Tailwind CSS", "Sass", "SCSS", "Styled Components", "Redux",
  "React Query", "TanStack Query", "Zustand", "Vite", "Webpack", "Remotion",
  // Backend / full-stack
  "Node.js", "Express", "Python", "FastAPI", "Java", "Spring", "Spring Boot",
  "C#", ".NET", "ASP.NET", "ASP.NET Core", "Go", "Rust", "Ruby", "PHP",
  "Kotlin", "Swift", "PostgreSQL", "MySQL", "SQL", "SQL Server", "MongoDB",
  "Supabase", "Firebase", "REST API", "REST APIs", "GraphQL", "Prisma",
  "Microservices", "Kafka", "HTTP",
  // Quality / craft
  "Accessibility", "WCAG", "Responsive Design", "UI Evaluation", "UX Evaluation",
  "UI/UX", "Figma", "Design Systems", "Performance Optimisation",
  "Web Performance", "SEO", "Testing", "Jest", "Vitest", "Playwright",
  "Cypress", "Storybook", "Unit Testing", "E2E Testing", "xUnit", "NUnit",
  // Platforms / tooling
  "Git", "GitHub", "GitLab", "Vercel", "Netlify", "AWS", "Azure", "GCP",
  "Docker", "Kubernetes", "Terraform", "CI/CD", "Jira",
  // Data / AI-adjacent
  "Three.js", "D3.js", "WebGL",
];

/** Normalise a skill name for comparison (case, punctuation, slashes). */
export function normaliseSkill(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9+.#]/g, "");
}

/** Short forms a JD may use that mean a taxonomy skill. */
export const SKILL_ALIASES: Record<string, string> = {
  node: "Node.js",
  postgres: "PostgreSQL",
  k8s: "Kubernetes",
  js: "JavaScript",
  ts: "TypeScript",
  "react.js": "React",
  "vue.js": "Vue",
  "nextjs": "Next.js",
  "springboot": "Spring Boot",
  "aspnet": "ASP.NET",
  "aspnetcore": "ASP.NET Core",
  "dotnet": ".NET",
  "c sharp": "C#",
};

/**
 * Alias groups: if any member is matched, the others are the same capability
 * and must not be listed as gaps (e.g. WCAG is part of Accessibility).
 */
export const SKILL_GROUPS: string[][] = [
  ["Accessibility", "WCAG"],
  ["REST API", "REST APIs"],
  ["Testing", "Unit Testing", "E2E Testing"],
  ["Sass", "SCSS"],
  ["Node.js", "Node"],
  ["PostgreSQL", "Postgres"],
  ["Spring", "Spring Boot"],
  [".NET", "ASP.NET", "ASP.NET Core"],
  ["AWS", "Amazon Web Services"],
  ["Azure", "Microsoft Azure"],
  ["GCP", "Google Cloud"],
  ["Kubernetes", "K8s"],
  ["SQL", "SQL Server"],
];

/** True if `skill` is covered by a matched skill in the same alias group. */
export function coveredByGroup(skill: string, matched: string[]): boolean {
  for (const group of SKILL_GROUPS) {
    if (!group.includes(skill)) continue;
    if (group.some((g) => g !== skill && matched.includes(g))) return true;
  }
  return false;
}

/** Canonical display name for a normalised skill, if known. */
export function canonicalSkill(normalised: string): string | undefined {
  return SKILL_TAXONOMY.find((s) => normaliseSkill(s) === normalised);
}
