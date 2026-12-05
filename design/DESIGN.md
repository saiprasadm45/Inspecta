---
name: Inspecta
colors:
  surface: '#121315'
  surface-dim: '#121315'
  surface-bright: '#38393b'
  surface-container-lowest: '#0d0e10'
  surface-container-low: '#1b1c1e'
  surface-container: '#1f2022'
  surface-container-high: '#292a2c'
  surface-container-highest: '#343537'
  on-surface: '#e3e2e5'
  on-surface-variant: '#bfc9c0'
  inverse-surface: '#e3e2e5'
  inverse-on-surface: '#303033'
  outline: '#8a938b'
  outline-variant: '#404942'
  surface-tint: '#93d5ad'
  primary: '#93d5ad'
  on-primary: '#003921'
  primary-container: '#2f6f4e'
  on-primary-container: '#acefc6'
  inverse-primary: '#296a49'
  secondary: '#87d7a7'
  on-secondary: '#003920'
  secondary-container: '#00623b'
  on-secondary-container: '#8adbaa'
  tertiary: '#ffb2b6'
  on-tertiary: '#561e24'
  tertiary-container: '#944f54'
  on-tertiary-container: '#ffd7d8'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#aef1c8'
  primary-fixed-dim: '#93d5ad'
  on-primary-fixed: '#002111'
  on-primary-fixed-variant: '#095133'
  secondary-fixed: '#a2f4c1'
  secondary-fixed-dim: '#87d7a7'
  on-secondary-fixed: '#002111'
  on-secondary-fixed-variant: '#005231'
  tertiary-fixed: '#ffdada'
  tertiary-fixed-dim: '#ffb2b6'
  on-tertiary-fixed: '#3a0810'
  on-tertiary-fixed-variant: '#723339'
  background: '#121315'
  on-background: '#e3e2e5'
  surface-variant: '#343537'
typography:
  display-lg:
    fontFamily: Manrope
    fontSize: 44px
    fontWeight: '600'
    lineHeight: 52px
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: Manrope
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 38px
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Manrope
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.025em
  headline-md:
    fontFamily: Manrope
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Manrope
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.015em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: -0.005em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
    letterSpacing: 0em
  label-lg:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0em
  label-md:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Geist
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.04em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system embodies technical precision paired with editorial elegance. Built for a privacy-first resume proof auditor, the interface communicates quiet authority, forensic clarity, and uncompromising trustworthiness.

The target audience—hiring managers, talent operations teams, and compliance-conscious organizations—requires a workspace that feels calm, focused, and free of visual noise. The UI should evoke confidence and objectivity, treating candidate verification as a deliberate, methodical craft rather than a gamified or flashy workflow.

The aesthetic blends **Minimalism** with **Corporate / Modern** structure:
- **Editorial Restraint:** Generous negative space, crisp typographic hierarchy, and a disciplined, low-chroma palette.
- **Forensic Precision:** Hairline 1px borders, flat tonal surfaces, and clear semantic status indicators.
- **Strict Exclusions:** No purple accents, no neon hues, no glowing buttons, no glassmorphism, and no decorative floating orbs.

## Colors

The design system defaults to a deep ink and charcoal dark mode engineered for extended reading and document auditing, with a warm ivory/parchment light theme available via toggle.

### Dark Theme (Default)
- **Canvas & Backgrounds:** Deep ink (`#0B0C0E`) for the primary application canvas and `#111315` for secondary structural regions.
- **Elevated Surfaces:** Graphite tones (`#16181D` for cards and panels; `#1E2128` for hover states, active rows, and popovers).
- **Borders:** Hairline 1px dividers in `#262932`.
- **Typography:** Warm off-white (`#F4F3EF`) for primary text and headings; muted slate (`#A1A1AA`) for secondary metadata and captions.
- **Primary Accent:** Restrained forest-green (`#2F6F4E`) for primary actions and focus states, paired with `#3E8E63` for hover states and active indicators.

### Semantic Status Colors
- **Verified:** `#3E8E63` (forest green)
- **Warning / Needs Review:** `#D97706` (amber)
- **Dead / Invalid:** `#DC2626` (crimson red)
- **Unverified / Pending:** `#71717A` (neutral gray)

### Light Theme (Warm Ivory / Parchment Toggle)
When toggled to light mode, the palette inverts to a warm parchment canvas (`#F7F5F0`) and crisp ivory surfaces (`#FFFFFF`), paired with deep ink typography (`#111315`), muted charcoal secondary text (`#52525B`), and subtle warm-gray hairline borders (`#E4E2DC`). The forest-green primary accent (`#2F6F4E`) and semantic status colors remain consistent across both modes.

## Typography

The typographic system pairs **Manrope** for editorial headlines with **Inter** for long-form body copy and **Geist** for technical metadata, timestamps, and verification labels.

- **Tight Editorial Tracking:** Display and headline levels use negative letter-spacing (`-0.015em` to `-0.03em`) to give headings a compact, authoritative presence.
- **Minimum Body Size:** All body copy maintains a strict minimum of `14px` (`body-md`) to ensure effortless legibility during dense resume audits.
- **Tabular Numerals:** Enable `font-variant-numeric: tabular-nums` on all Geist labels used for dates, confidence scores, and audit counts so columns align cleanly.

## Layout & Spacing

The design system uses a **12-column fluid grid** constrained within a `1440px` maximum container width, preserving comfortable line lengths for document review while utilizing wide viewports for side-by-side comparison.

### Responsive Breakpoints
- **Desktop (`>= 1024px`):** 12-column grid with `24px` (`1.5rem`) gutters and `32px` (`2rem`) outer margins. Primary audit views use a split-pane layout (e.g., 7 columns for the resume document, 5 columns for the verification drawer).
- **Tablet (`768px - 1023px`):** 8-column grid with `20px` gutters and `24px` outer margins. Split-pane views collapse into a tabbed or stacked drawer.
- **Mobile (`< 768px`):** 4-column grid with `16px` gutters and `16px` outer margins. All multi-column cards stack vertically with `16px` (`space-md`) vertical gaps.

## Elevation & Depth

Hierarchy is established through **tonal layers** and **low-contrast 1px hairline outlines** rather than heavy drop shadows or translucent blurs.

- **Tonal Stacking:** Surfaces step upward in luminance from the `#0B0C0E` canvas to `#111315` structural panels, `#16181D` cards, and `#1E2128` interactive popovers.
- **Hairline Borders:** Every elevated container is crisp and flat, bounded by a 1px solid `#262932` border.
- **Subtle Shadows:** Shadows are reserved strictly for floating menus, dropdowns, and modal dialogs (`0 8px 24px rgba(0, 0, 0, 0.4)` in dark mode; `0 8px 24px rgba(17, 19, 21, 0.08)` in light mode). No ambient glows or glassmorphic backdrop blurs are permitted.

## Shapes

The shape language is restrained and architectural, favoring **8px to 12px corner radii** that soften technical edges without appearing playful.

- **Inputs, Buttons & Small Cards:** `8px` (`0.5rem`) radius.
- **Primary Panels, Modals & Audit Cards:** `12px` (`0.75rem`) radius.
- **Status Chips & Badges:** `6px` (`0.375rem`) radius for structured, rectangular precision rather than pill shapes.

## Components

All components adhere to flat surfaces, 1px hairline borders (`#262932`), and restrained forest-green (`#2F6F4E`) or semantic status accents.

- **Buttons:**
  - *Primary:* Solid `#2F6F4E` fill with `#F4F3EF` text, `8px` radius, and `#3E8E63` hover state. No drop shadows or glows.
  - *Secondary:* `#16181D` surface with 1px `#262932` border and `#F4F3EF` text; transitions to `#1E2128` on hover.
  - *Ghost:* Transparent background with `#A1A1AA` text, shifting to `#F4F3EF` on `#1E2128` hover.
- **Chips (Verification Status Badges):** Compact `6px`-radius badges using `label-md` (`12px` Geist) with a 6px leading status dot. Tinted at 12% opacity of the semantic color with a 1px border at 25% opacity (e.g., Verified `#3E8E63`, Warning `#D97706`, Dead `#DC2626`, Unverified `#71717A`).
- **Lists (Audit Claim Rows):** Full-width rows separated by 1px `#262932` bottom dividers, `16px` vertical padding, and `#1E2128` hover highlight. Left-aligned claim summary, right-aligned status chip and timestamp.
- **Checkboxes & Radio Buttons:** `16px` controls with 1px `#262932` borders on `#111315` fill. Checked states fill with `#2F6F4E` and a crisp `#F4F3EF` checkmark.
- **Input Fields:** `#111315` background, 1px `#262932` border, `8px` radius, `14px` Inter text. Focus state applies a 1px `#3E8E63` border.
- **Cards:** `#16181D` surface, 1px `#262932` border, `12px` radius, and `24px` (`space-lg`) internal padding.
- **Proof Auditor Split-Pane & Privacy Banner:** A dedicated two-column workspace separating the parsed resume document from the source-verification drawer, anchored by a subtle top-level privacy status bar indicating local/zero-retention processing.