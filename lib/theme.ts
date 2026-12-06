import { z } from "zod";
import { DEFAULT_THEME, THEME_STORAGE_KEY } from "@/lib/constants";

export const ThemeSchema = z.enum(["dark", "light"]);
export type Theme = z.infer<typeof ThemeSchema>;

export const THEME_CHANGE_EVENT = "inspecta-theme-change";

export function parseStoredTheme(raw: string | null | undefined): Theme {
  const parsed = ThemeSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_THEME;
}

export function getOppositeTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

export function readSavedTheme(storage?: Pick<Storage, "getItem"> | null): Theme {
  if (!storage) {
    return DEFAULT_THEME;
  }
  try {
    return parseStoredTheme(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(
  theme: Theme,
  storage?: Pick<Storage, "setItem"> | null,
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota/privacy-mode errors; theme still updates in memory.
  }
}

export function applyThemeToDocument(
  theme: Theme,
  root: Pick<HTMLElement, "classList"> | null = typeof document !== "undefined"
    ? document.documentElement
    : null,
): void {
  if (!root) {
    return;
  }
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

/** Inline pre-hydration script to prevent light/dark flash on initial load. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"){document.documentElement.classList.remove("dark");}else{document.documentElement.classList.add("dark");}}catch(e){document.documentElement.classList.add("dark");}})();`;
