import { setTheme, signal } from "nsh";
import { Fonts } from "termlevel/native";
import theme from "../../theme.json";

/** One selectable family: the `fontFamily` value and the name Settings shows. */
export interface FontChoice {
  id: string;
  label: string;
}

/** Generic families the system font database never lists, because they are not families. */
const systemInterface: FontChoice = { id: "system-ui", label: "System" };
const systemMono: FontChoice = { id: "ui-monospace", label: "System Mono" };

/** The terminal default: bundled Latin and Chinese faces, then the system monospace. */
const defaultMono = theme.cssVars.theme["font-mono"];

/** Families kept at the top of each list, in this order, when the Mac has them. */
const preferredInterface = ["Helvetica Neue", "Avenir Next", "Gill Sans", "Futura", "Georgia"];
const preferredMono = ["Menlo", "Monaco", "Courier New", "Andale Mono"];

/** Lists used when the system font database cannot be read. */
const fallbackInterface = [
  systemInterface,
  ...preferredInterface.map((name) => ({ id: name, label: name })),
];
const fallbackMono = [
  { id: defaultMono, label: "JetBrains Mono" },
  ...preferredMono.map((name) => ({ id: name, label: name })),
  systemMono,
];

interface InstalledFamily {
  name: string;
  mono: boolean;
}

let catalog: { interface: readonly FontChoice[]; mono: readonly FontChoice[] } | null = null;

/** Every family the Mac reports, once, in the platform's own UI order. */
function installedFamilies(): readonly InstalledFamily[] {
  try {
    return Fonts.families();
  } catch {
    return [];
  }
}

function choice(name: string): FontChoice {
  return { id: name, label: name };
}

function buildCatalog() {
  const families = installedFamilies();
  if (!families.length) return { interface: fallbackInterface, mono: fallbackMono };
  const names = families.map((family) => family.name);
  const present = new Set(names);
  const mono = families.filter((family) => family.mono).map((family) => family.name);
  const fixed = new Set(mono);
  return {
    interface: [
      systemInterface,
      ...preferredInterface.filter((name) => present.has(name)).map(choice),
      ...names.filter((name) => !preferredInterface.includes(name)).map(choice),
    ],
    // The default stack already starts with JetBrains Mono, so the bare family
    // and its Chinese fallback are never listed as two choices.
    mono: [
      { id: defaultMono, label: "JetBrains Mono" },
      ...preferredMono.filter((name) => fixed.has(name)).map(choice),
      ...mono.filter((name) => !preferredMono.includes(name) && name !== "JetBrains Mono").map(choice),
      systemMono,
    ],
  };
}

/** Families Settings → Appearance offers: the system list, preferred families first. */
export function interfaceFontChoices(): readonly FontChoice[] {
  catalog ??= buildCatalog();
  return catalog.interface;
}

/** Families Settings → Terminal offers: fixed pitch only, preferred families first. */
export function monoFontChoices(): readonly FontChoice[] {
  catalog ??= buildCatalog();
  return catalog.mono;
}

export const interfaceFont = signal<string>(systemInterface.id);
export const monoFont = signal<string>(defaultMono);

/** Point the theme tokens at the chosen families so `font-sans` and `font-mono` follow. */
export function applyFonts() {
  setTheme({
    cssVars: {
      theme: { ...theme.cssVars.theme, "font-sans": interfaceFont(), "font-mono": monoFont() },
      light: theme.cssVars.light,
      dark: theme.cssVars.dark,
    },
  });
}
