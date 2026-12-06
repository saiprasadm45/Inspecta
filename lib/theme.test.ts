import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, THEME_STORAGE_KEY } from "@/lib/constants";
import {
  THEME_INIT_SCRIPT,
  applyThemeToDocument,
  getOppositeTheme,
  parseStoredTheme,
  readSavedTheme,
  saveTheme,
} from "@/lib/theme";

function collectTsxFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsxFiles(full));
    } else if (entry.name.endsWith(".tsx")) {
      files.push(full);
    }
  }
  return files;
}

describe("theme helpers", () => {
  it("parses stored themes and falls back safely to default dark theme", () => {
    expect(parseStoredTheme("dark")).toBe("dark");
    expect(parseStoredTheme("light")).toBe("light");
    expect(parseStoredTheme(null)).toBe(DEFAULT_THEME);
    expect(parseStoredTheme("purple")).toBe(DEFAULT_THEME);
    expect(getOppositeTheme("dark")).toBe("light");
    expect(getOppositeTheme("light")).toBe("dark");
  });

  it("reads and persists theme in localStorage-compatible storage and handles errors", () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };

    expect(readSavedTheme(mockStorage)).toBe("dark");
    saveTheme("light", mockStorage);
    expect(store.get(THEME_STORAGE_KEY)).toBe("light");
    expect(readSavedTheme(mockStorage)).toBe("light");

    const brokenStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(readSavedTheme(brokenStorage)).toBe("dark");
    expect(() => saveTheme("light", brokenStorage)).not.toThrow();
  });

  it("toggles dark class on root element and executes pre-hydration script cleanly", () => {
    const classes = new Set<string>();
    const classList = {
      add: (name: string) => {
        classes.add(name);
      },
      remove: (name: string) => {
        classes.delete(name);
      },
    } as unknown as DOMTokenList;

    applyThemeToDocument("dark", { classList });
    expect(classes.has("dark")).toBe(true);
    applyThemeToDocument("light", { classList });
    expect(classes.has("dark")).toBe(false);

    const runInit = (saved: string | null) => {
      const cls = new Set<string>();
      const fakeDoc = {
        documentElement: {
          classList: {
            add: (c: string) => cls.add(c),
            remove: (c: string) => cls.delete(c),
          },
        },
      };
      const fakeStorage = { getItem: () => saved };
      new Function("localStorage", "document", THEME_INIT_SCRIPT)(fakeStorage, fakeDoc);
      return cls.has("dark");
    };

    expect(runInit(null)).toBe(true);
    expect(runInit("dark")).toBe(true);
    expect(runInit("light")).toBe(false);
    expect(runInit("invalid")).toBe(true);
  });

  it("ensures every screen/component uses CSS variables with zero hardcoded hex colors or cookies", () => {
    const rootDir = process.cwd();
    const tsxFiles = [
      ...collectTsxFiles(path.join(rootDir, "app")),
      ...collectTsxFiles(path.join(rootDir, "components")),
    ];

    expect(tsxFiles.length).toBeGreaterThan(0);

    for (const file of tsxFiles) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(content).not.toContain("document.cookie");
    }
  });
});
