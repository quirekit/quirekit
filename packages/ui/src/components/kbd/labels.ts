import { isApple } from "./platform";

const keyNames: Readonly<Record<string, string>> = { "⌘": "Command", "⌥": "Option", "⌃": "Control", "⇧": "Shift", "↵": "Enter", "↑": "Arrow up", "↓": "Arrow down", "←": "Arrow left", "→": "Arrow right", "Esc": "Escape" };
/** Modifiers in the order they are written, as an Apple symbol and as a word. */
const modifiers = [["⌘", "Ctrl", /^(?:⌘|Cmd|Command|Meta)$/iu], ["⌃", "Ctrl", /^(?:⌃|Ctrl|Control)$/iu],
  ["⌥", "Alt", /^(?:⌥|Alt|Option)$/iu], ["⇧", "Shift", /^(?:⇧|Shift)$/iu]] as const;
/** Catalog notation for the platform's own command key. */
const command = /Ctrl\s*\/\s*⌘|⌘\s*\/\s*Ctrl|\bMod\b/gu;

/**
 * @param key - A single key name or a compact shortcut from a command catalog.
 * @param apple - Whether the reader has Apple hardware.
 * @returns The explicit modifiers and the final key, preserving literal plus signs.
 */
function expandKey(key: string, apple: boolean): string[] {
  key = key.replace(command, apple ? "⌘" : "Ctrl");
  const symbols = key.match(/^[⌘⌥⌃⇧]+/u)?.[0];
  if (symbols) {
    const rest = key.slice(symbols.length).trim().replace(/^\+\s*(?=.)/u, "");
    return rest ? [...symbols, ...expandKey(rest, apple)] : [...symbols];
  }
  const prefix = key.match(/^(?:(?:Ctrl|Control|Alt|Option|Shift|Meta|Cmd|Command)\s*\+\s*)+(?=.)/iu)?.[0];
  if (!prefix) return [key];
  return [...prefix.split(/\s*\+\s*/u).slice(0, -1), key.slice(prefix.length)];
}

/**
 * Names a shortcut for assistive technology.
 * @param keys - Key sequence supplied by the host.
 * @param apple - Whether the reader has Apple hardware; detected unless a server-rendered page decides.
 * @returns A readable shortcut name, replaceable through the label prop.
 */
export function keyLabel(keys: readonly string[], apple = isApple()): string {
  return keys.flatMap(key => expandKey(key, apple)).map(key => keyNames[key] ?? key).join(" + ");
}

/**
 * Writes a shortcut the way the viewer's system does: `⌘⇧S` on Apple hardware, `Ctrl+Shift+S` elsewhere.
 * An explicit ⌘ or ⌥ always reads as an Apple shortcut.
 * @param keys - Key sequence supplied by the host; `Ctrl/⌘` and `Mod` stand for the platform's command key.
 * @param apple - Whether the reader has Apple hardware; detected unless a server-rendered page decides.
 * @returns One chord for keycaps, tooltips and menu rows.
 */
export function chordText(keys: readonly string[], apple = isApple()): string {
  const parts = keys.flatMap(key => expandKey(key, apple));
  if (parts.length === 1 && apple) return parts[0]!;
  if (parts.length > 1 && (apple || parts.some(key => key === "⌘" || key === "⌥"))) {
    const held = modifiers.filter(([, , names]) => parts.some(key => names.test(key))).map(([symbol]) => symbol);
    return [...held, ...parts.filter(key => !modifiers.some(([, , names]) => names.test(key)))].join("");
  }
  return parts.map(key => modifiers.find(([symbol]) => symbol === key && key !== "⌘" && key !== "⌥")?.[1] ?? key).join("+");
}

/**
 * Rewrites the shortcuts named inside a sentence, tooltip or label.
 * @param text - Copy that may contain the catalog notation, such as `Ctrl/⌘+Shift+S` or `Undo · Ctrl/⌘ Z`.
 * @returns The same copy with each shortcut written for the viewer's platform.
 */
export function formatQuireKitShortcut(text: string): string {
  return text.replace(/(?:Ctrl\s*\/\s*⌘|⌘\s*\/\s*Ctrl)(?:\s*\+\s*|\s)?((?:(?:Shift|Alt)(?:\s*\+\s*|\s))*)([A-Z0-9](?![\w])|(?:Enter|Delete|Backspace)\b)?/gu,
    (match, held: string, key: string | undefined) => key === undefined ? match.replace(command, chordText(["Mod"]))
      : chordText(["Mod", ...held.split(/[\s+]+/u).filter(Boolean), key]));
}
