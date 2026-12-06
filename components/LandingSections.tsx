import { CheckCircle2, Code2, FileCheck2, Link2, Mail, Shield } from "lucide-react";

const CAPABILITIES = [
  {
    icon: Link2,
    title: "Link verification",
    description:
      "Every portfolio URL, publication link, and live demo is resolved in real time to catch 404s, broken builds, and invalid TLS before a recruiter clicks.",
    meta: "HTTP Status · TLS Check · Content Inspection",
    span: "md:col-span-7",
  },
  {
    icon: Code2,
    title: "GitHub repository analysis",
    description:
      "Inspects repository existence, README presence, primary languages, and recent commits to cross-check project claims.",
    meta: "Commits · Languages · README",
    span: "md:col-span-5",
  },
  {
    icon: Mail,
    title: "Email checks",
    description:
      "Validates contact address syntax and catches common domain typos so you never miss an interview reply.",
    meta: "Syntax · Typo Guard",
    span: "md:col-span-5",
  },
  {
    icon: FileCheck2,
    title: "Actionable proof reports",
    description:
      "Generates a deterministic Proof Score and line-by-line audit trail highlighting which claims are verified, stale, or unreachable.",
    meta: "Print-to-PDF Export · Remediation Steps",
    span: "md:col-span-7",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Upload PDF or DOCX",
    description:
      "Drop your resume in the browser. Links and project context are extracted in memory and reviewed before scanning.",
  },
  {
    step: "02",
    title: "Live Proof Verification",
    description:
      "Inspecta checks live demos, GitHub repository metadata, and email syntax concurrently within strict timeouts.",
  },
  {
    step: "03",
    title: "Authoritative Audit Report",
    description:
      "Review your Proof Score and fix broken demos or stale links before sending your next application.",
  },
] as const;

const PRIVACY_PILLARS = [
  "Zero database writes or file persistence",
  "No account, login, or email required",
  "Session cleared immediately on tab close",
] as const;

export function LandingSections() {
  return (
    <>
      <section className="mx-auto w-full max-w-7xl border-t border-border px-4 py-16 sm:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="mb-2 font-mono text-xs font-medium tracking-wider text-accent-text">
            CAPABILITIES
          </p>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Forensic verification for every claim
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {CAPABILITIES.map(({ icon: Icon, title, description, meta, span }) => (
            <div
              key={title}
              className={`${span} flex flex-col justify-between space-y-6 rounded-xl border border-border bg-card p-6`}
            >
              <div className="space-y-2.5">
                <Icon className="h-5 w-5 text-accent-text" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
              <p className="border-t border-border pt-4 font-mono text-xs text-muted-foreground">
                {meta}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="how-it-works"
        className="mx-auto w-full max-w-7xl border-t border-border px-4 py-16 sm:px-8"
      >
        <div className="mb-10 max-w-2xl">
          <p className="mb-2 font-mono text-xs font-medium tracking-wider text-accent-text">
            WORKFLOW
          </p>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            How It Works
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {WORKFLOW_STEPS.map(({ step, title, description }) => (
            <div
              key={step}
              className="space-y-3 rounded-xl border border-border bg-card p-6"
            >
              <span className="font-mono text-xs font-medium text-accent-text">{step}</span>
              <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="privacy"
        className="mx-auto w-full max-w-7xl border-t border-border px-4 py-16 sm:px-8"
      >
        <div className="grid grid-cols-1 items-center gap-8 rounded-xl border border-border bg-card p-8 md:p-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-accent-text">
              <Shield className="h-5 w-5" aria-hidden="true" />
              <span className="font-mono text-xs font-medium tracking-wider">
                ZERO-RETENTION ARCHITECTURE
              </span>
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              Parsed in memory. Never stored.
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              Your resume contains sensitive personal history. Inspecta processes your document
              ephemerally — no databases, no analytics cookies, and no third-party tracking.
            </p>
          </div>
          <div className="space-y-3 lg:col-span-5">
            {PRIVACY_PILLARS.map((pillar) => (
              <div
                key={pillar}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
                <span className="text-sm text-foreground">{pillar}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
