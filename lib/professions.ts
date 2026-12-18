// Professions people can pick (optional) in onboarding or Dashboard → Profile; the icon shows next to their name on the leaderboard.
//
// Adding one? Add an entry below, nothing else:
//   key   – lowercase-kebab-case, stable forever (it's what we store; never rename one, add a new one instead)
//   label – what people see, sentence case
//   also  – extra search words, space-separated (optional)
//   icon  – SVG path `d` on a 16×16 grid, drawn as a 1.5px round stroke with no fill, like the icons in components/ui.tsx
// `npm test` checks the format (lib/professions.test.ts).

export type Profession = { label: string; also?: string; icon: string };

export const PROFESSIONS = {
  'software-developer': { label: 'Software developer', also: 'engineer programmer coder swe', icon: 'M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5' },
  'frontend-developer': { label: 'Frontend developer', also: 'web react css javascript', icon: 'M2 3.5h12v9H2zM2 6h12M4 4.75h.01' },
  'backend-developer': { label: 'Backend developer', also: 'api server', icon: 'M2.5 2.5h11V7h-11zM2.5 9h11v4.5h-11zM5 4.75h.01M5 11.25h.01' },
  'full-stack-developer': { label: 'Full-stack developer', also: 'fullstack web', icon: 'M8 2l6 3-6 3-6-3zM2 8l6 3 6-3M2 11l6 3 6-3' },
  'mobile-developer': { label: 'Mobile developer', also: 'ios android app', icon: 'M4.5 1.5h7v13h-7zM7 12h2' },
  'devops-engineer': { label: 'DevOps engineer', also: 'platform sre infrastructure ci cd site reliability', icon: 'M8 8C6.5 6 5.5 5 4 5a3 3 0 0 0 0 6c1.5 0 2.5-1 4-3s2.5-3 4-3a3 3 0 0 1 0 6c-1.5 0-2.5-1-4-3z' },
  'cloud-engineer': { label: 'Cloud engineer', also: 'aws gcp azure architect', icon: 'M4.5 12.5h7a3 3 0 0 0 .3-6A4 4 0 0 0 4 7a2.75 2.75 0 0 0 .5 5.5z' },
  'data-engineer': { label: 'Data engineer', also: 'database etl pipeline sql', icon: 'M2.5 4c0-1.1 2.5-2 5.5-2s5.5.9 5.5 2-2.5 2-5.5 2-5.5-.9-5.5-2zM2.5 4v8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2V4M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2' },
  'data-scientist': { label: 'Data scientist', also: 'analyst analytics statistics', icon: 'M2.5 13.5h11M4.5 11V8M7.5 11V4M10.5 11V6.5' },
  'ml-engineer': { label: 'Machine learning engineer', also: 'ml ai mlops deep learning', icon: 'M3 5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM3 14a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM13 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM4.1 4.6l2.8 2.6M4.1 11.4l2.8-2.6M9.5 8h2' },
  'ai-researcher': { label: 'AI researcher', also: 'research scientist llm', icon: 'M8 1.5l1.5 5 5 1.5-5 1.5L8 14.5l-1.5-5-5-1.5 5-1.5z' },
  designer: { label: 'Designer', also: 'graphic visual brand product', icon: 'M8 1.5l4.5 6L8 14.5l-4.5-7zM8 1.5V7' },
  'ui-ux-designer': { label: 'UI/UX designer', also: 'ux ui interaction user experience', icon: 'M2.5 2.5h11v8h-5M2.5 2.5v8h3M8 8l5.5 2-2.5 1-1 2.5z' },
  'qa-engineer': { label: 'QA / test engineer', also: 'quality testing automation sdet', icon: 'M5 6.5a3 3 0 0 1 6 0v3a3 3 0 0 1-6 0zM8 6.5v6M2.5 8H5M11 8h2.5M3 4.5l2 1.5M13 4.5l-2 1.5M3 12.5l2-1M13 12.5l-2-1' },
  'security-engineer': { label: 'Security engineer', also: 'appsec infosec pentest', icon: 'M8 1.5l5.5 2v4c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7v-4z' },
  'embedded-engineer': { label: 'Embedded engineer', also: 'firmware hardware iot', icon: 'M4.5 4.5h7v7h-7zM6.5 2v2.5M9.5 2v2.5M6.5 11.5V14M9.5 11.5V14M2 6.5h2.5M2 9.5h2.5M11.5 6.5H14M11.5 9.5H14' },
  'game-developer': { label: 'Game developer', also: 'gamedev unity unreal', icon: 'M4.5 5h7a3 3 0 0 1 3 3.5l-.5 2.5a1.5 1.5 0 0 1-2.6.7L10 10H6l-1.4 1.7A1.5 1.5 0 0 1 2 11l-.5-2.5A3 3 0 0 1 4.5 5zM5 7v2M4 8h2M11 8h.01' },
  'engineering-manager': { label: 'Engineering manager', also: 'lead cto head tech lead', icon: 'M6 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM1.5 14c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5M11 2.2a2.5 2.5 0 0 1 0 4.6M12.5 9.8c1.2.6 2 2 2 3.7' },
  'product-manager': { label: 'Product manager', also: 'pm product owner', icon: 'M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 8h.01' },
  'technical-writer': { label: 'Technical writer', also: 'docs documentation devrel', icon: 'M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3M5.5 8h5M5.5 10.5h5' },
  founder: { label: 'Founder', also: 'indie hacker entrepreneur startup ceo', icon: 'M8 1.5c2.5 1.5 3.5 4 3.5 7L10 11H6L4.5 8.5c0-3 1-5.5 3.5-7zM6 11l-1.5 3M10 11l1.5 3M8 6h.01' },
  student: { label: 'Student', also: 'learner university bootcamp', icon: 'M1.5 6L8 3l6.5 3L8 9zM4 7.2V11c1 1 2.5 1.5 4 1.5s3-.5 4-1.5V7.2M14.5 6v4' },
  other: { label: 'Other', icon: 'M3.5 8h.01M8 8h.01M12.5 8h.01' },
} as const satisfies Record<string, Profession>;

export type ProfessionKey = keyof typeof PROFESSIONS;
export const PROFESSIONS_SOURCE = 'https://github.com/TanjinAlam/agentusage/blob/main/lib/professions.ts';

export const isProfession = (k: unknown): k is ProfessionKey => typeof k === 'string' && Object.hasOwn(PROFESSIONS, k);

/** Keys whose label or search words contain every typed word, in list order ("Other" always last). */
export function searchProfessions(q: string): ProfessionKey[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return (Object.entries(PROFESSIONS) as [ProfessionKey, Profession][])
    .filter(([, p]) => { const hay = `${p.label} ${p.also ?? ''}`.toLowerCase(); return words.every((w) => hay.includes(w)); })
    .map(([k]) => k);
}
