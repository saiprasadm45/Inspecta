export const THEME_STORAGE_KEY = "inspecta-theme";
export const DEFAULT_THEME = "dark" as const;

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_PAGES = 5;
export const MAX_EXTRACTED_LINKS = 50;
export const CONTEXT_WINDOW_CHARS = 320;

export const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".docx"] as const;

export const ALLOWED_RESUME_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const UPLOAD_ERRORS = {
  REQUIRED: "Please choose a PDF or DOCX resume to inspect.",
  EMPTY_FILE: "This file appears to be empty — please choose a valid resume.",
  TOO_LARGE: "This file is too large — try a smaller PDF or DOCX under 5 MB.",
  UNSUPPORTED_TYPE: "Unsupported file format — please upload a .pdf or .docx resume.",
  EXTRACT_FAILED: "We couldn't read that resume right now — please try again.",
  INVALID_LINK_URL: "Enter a valid web link (https://...) or email address.",
  NO_LINKS_SELECTED: "Select at least one link to include in the check.",
} as const;

export const PDF_MAGIC_PREFIX = "%PDF-";
export const DOCX_MAGIC_BYTES = [0x50, 0x4b, 0x03, 0x04] as const;

export const EXTRACTION_ERRORS = {
  EMPTY_FILE: "This file appears to be empty — please choose a valid resume.",
  NOT_A_PDF: "This doesn't look like a valid PDF file — try exporting it as a PDF again.",
  NOT_A_DOCX:
    "This doesn't look like a valid Word (.docx) file — please upload a .docx or .pdf resume.",
  RENAMED_PDF_AS_DOCX:
    "This file looks like a PDF renamed to .docx — please rename it to .pdf and try again.",
  PASSWORD_PROTECTED:
    "This PDF is password-protected — please remove the password and upload it again.",
  CORRUPTED_PDF:
    "We couldn't read this PDF — the file may be corrupted. Try re-exporting it.",
  CORRUPTED_DOCX:
    "We couldn't read this Word file — it may be corrupted or password-protected. Try saving it again.",
  TOO_MANY_PAGES:
    "This PDF has more than 5 pages — please upload a resume up to 5 pages.",
} as const;

export const LINKEDIN_HOSTS = new Set([
  "linkedin.com",
  "www.linkedin.com",
  "lnkd.in",
]);

export const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);

export const GITHUB_RESERVED_PATHS = new Set([
  "about",
  "account",
  "collections",
  "contact",
  "enterprise",
  "explore",
  "features",
  "issues",
  "login",
  "marketplace",
  "new",
  "notifications",
  "orgs",
  "pricing",
  "pulls",
  "search",
  "security",
  "settings",
  "signup",
  "sponsors",
  "topics",
  "trending",
]);

export const DOCS_HOSTS = new Set([
  "docs.google.com",
  "drive.google.com",
  "notion.so",
  "www.notion.so",
  "arxiv.org",
  "www.arxiv.org",
  "readthedocs.org",
  "speakerdeck.com",
  "www.slideshare.net",
  "slideshare.net",
  "npmjs.com",
  "www.npmjs.com",
]);

export const DOCS_HOST_SUFFIXES = [
  ".notion.site",
  ".gitbook.io",
  ".readthedocs.io",
  ".readthedocs.org",
] as const;

export const OTHER_SOCIAL_HOSTS = new Set([
  "x.com",
  "www.x.com",
  "twitter.com",
  "www.twitter.com",
  "leetcode.com",
  "www.leetcode.com",
  "codeforces.com",
  "codechef.com",
  "www.codechef.com",
  "hackerrank.com",
  "www.hackerrank.com",
  "kaggle.com",
  "www.kaggle.com",
  "stackoverflow.com",
  "medium.com",
  "www.medium.com",
  "dev.to",
  "behance.net",
  "www.behance.net",
  "dribbble.com",
  "www.dribbble.com",
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "instagram.com",
  "www.instagram.com",
  "facebook.com",
  "www.facebook.com",
  "threads.net",
  "bsky.app",
  "t.me",
  "discord.gg",
]);

export const DEMO_HOST_SUFFIXES = [
  ".vercel.app",
  ".netlify.app",
  ".herokuapp.com",
  ".onrender.com",
  ".railway.app",
  ".fly.dev",
  ".pages.dev",
  ".web.app",
  ".firebaseapp.com",
  ".amplifyapp.com",
  ".azurewebsites.net",
  ".glitch.me",
  ".replit.app",
  ".replit.dev",
  ".streamlit.app",
  ".workers.dev",
  ".surge.sh",
] as const;

export const DEMO_HOSTS = new Set([
  "codepen.io",
  "codesandbox.io",
  "stackblitz.com",
  "huggingface.co",
]);

export const PORTFOLIO_HOSTS = new Set([
  "read.cv",
  "bento.me",
  "linktr.ee",
  "about.me",
]);

export const PORTFOLIO_HOST_SUFFIXES = [".carrd.co"] as const;

/** Tech-stack tokens that look like domains (e.g., Next.js, Socket.io) without a scheme. */
export const TECH_TOKEN_FALSE_POSITIVES = new Set([
  "next.js",
  "node.js",
  "react.js",
  "vue.js",
  "nuxt.js",
  "nest.js",
  "express.js",
  "three.js",
  "chart.js",
  "d3.js",
  "p5.js",
  "alpine.js",
  "ember.js",
  "backbone.js",
  "knockout.js",
  "anime.js",
  "prism.js",
  "reveal.js",
  "pdf.js",
  "socket.io",
  "deno.land",
]);

export const DEMO_CUE_WORDS = /\b(live|demo|deployed|deployment|preview|app|try\s+it|hosted)\b/i;
export const PORTFOLIO_CUE_WORDS = /\b(portfolio|website|personal\s+site|homepage|blog)\b/i;

export * from "@/lib/verifierConstants";
