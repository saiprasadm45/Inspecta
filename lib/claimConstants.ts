export type TechSignalSpec = {
  label: string;
  pattern: RegExp;
  expectedLanguages: readonly string[];
};

export const TECH_SIGNAL_SPECS: readonly TechSignalSpec[] = [
  { label: "React", pattern: /\breact(?:\.js|js)?\b/i, expectedLanguages: ["TypeScript", "JavaScript"] },
  { label: "Next.js", pattern: /\bnext(?:\.js|js)\b/i, expectedLanguages: ["TypeScript", "JavaScript"] },
  { label: "Vue", pattern: /\bvue(?:\.js|js)?\b/i, expectedLanguages: ["Vue", "TypeScript", "JavaScript"] },
  { label: "Angular", pattern: /\bangular\b/i, expectedLanguages: ["TypeScript", "JavaScript"] },
  { label: "Svelte", pattern: /\bsvelte(?:kit)?\b/i, expectedLanguages: ["Svelte", "TypeScript", "JavaScript"] },
  { label: "Node.js", pattern: /\bnode(?:\.js|js)\b/i, expectedLanguages: ["TypeScript", "JavaScript"] },
  { label: "Express", pattern: /\bexpress(?:\.js)?\b/i, expectedLanguages: ["TypeScript", "JavaScript"] },
  { label: "Socket.io", pattern: /\bsocket\.io\b/i, expectedLanguages: ["TypeScript", "JavaScript"] },
  { label: "TypeScript", pattern: /\btypescript\b/i, expectedLanguages: ["TypeScript"] },
  { label: "JavaScript", pattern: /\bjavascript\b/i, expectedLanguages: ["JavaScript", "TypeScript"] },
  { label: "Python", pattern: /\bpython\b/i, expectedLanguages: ["Python", "Jupyter Notebook"] },
  { label: "Django", pattern: /\bdjango\b/i, expectedLanguages: ["Python"] },
  { label: "FastAPI", pattern: /\bfastapi\b/i, expectedLanguages: ["Python"] },
  { label: "Flask", pattern: /\bflask\b/i, expectedLanguages: ["Python"] },
  { label: "Go", pattern: /\b(?:golang|\bgo\b)\b/i, expectedLanguages: ["Go"] },
  { label: "Rust", pattern: /\brust\b/i, expectedLanguages: ["Rust"] },
  { label: "Java", pattern: /\bjava\b(?!script)/i, expectedLanguages: ["Java", "Kotlin"] },
  { label: "Spring Boot", pattern: /\bspring(?:\s+boot)?\b/i, expectedLanguages: ["Java", "Kotlin"] },
  { label: "Kotlin", pattern: /\bkotlin\b/i, expectedLanguages: ["Kotlin"] },
  { label: "C++", pattern: /(?:^|[\s,(/])c\+\+(?=$|[\s,.)/])/i, expectedLanguages: ["C++", "C"] },
  { label: "C#", pattern: /(?:^|[\s,(/])c#(?=$|[\s,.)/])/i, expectedLanguages: ["C#"] },
  { label: "Ruby", pattern: /\bruby(?:\s+on\s+rails)?\b/i, expectedLanguages: ["Ruby"] },
  { label: "PHP", pattern: /\bphp\b/i, expectedLanguages: ["PHP"] },
  { label: "Laravel", pattern: /\blaravel\b/i, expectedLanguages: ["PHP"] },
  { label: "Swift", pattern: /\bswift(?:ui)?\b/i, expectedLanguages: ["Swift"] },
  { label: "Flutter", pattern: /\b(?:flutter|dart)\b/i, expectedLanguages: ["Dart"] },
  { label: "Solidity", pattern: /\bsolidity\b/i, expectedLanguages: ["Solidity"] },
] as const;

export const ACTIVE_STATUS_CLAIM_RE =
  /\b(actively\s+building|actively\s+maintained|in\s+progress|ongoing|currently\s+building)\b/i;

export const MIN_EXPECTED_LANGUAGE_SHARE_PCT = 5;
