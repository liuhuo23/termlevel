import { t } from "nsh/i18n";

/**
 * A UI string in the user's language.
 *
 * The app's English text is both the key and the fallback, so a string that
 * is not a message (a file name, a host label, a commit subject) passes
 * through untouched: only keys the app has translations for are translated.
 *
 * `%{name}` patterns are filled from `vars`. Call it where the text shows:
 * reading it follows the language, so changing the language updates it.
 */
export function tr(text: string | null | undefined, vars?: Record<string, unknown>): string {
  if (text == null) return "";
  const out = vars ? t(text, vars) : t(text);
  if (out === text) return text;
  if (isMissingTranslation(out, text)) return vars ? fill(text, vars) : text;
  return out;
}

/** `t` returns `<locale>.<key>` for a key no language has. */
function isMissingTranslation(text: string, key: string): boolean {
  return text.length > key.length
    && text.endsWith(key)
    && text.charAt(text.length - key.length - 1) === "."
    && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*\./.test(text);
}

/** Fills a message's patterns where no translation exists, so English keeps its values. */
function fill(text: string, vars: Record<string, unknown>): string {
  return text.replace(/%\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match);
}
