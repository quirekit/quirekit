const keyNames: Readonly<Record<string, string>> = { "⌘": "Command", "⌥": "Option", "⌃": "Control", "⇧": "Shift", "↵": "Enter", "↑": "Arrow up", "↓": "Arrow down", "←": "Arrow left", "→": "Arrow right", "Esc": "Escape" };
/**
 * @param key - A single key name or a compact shortcut from a command catalog.
 * @returns The explicit modifiers and the final key, preserving literal plus signs.
 */
function expandKey(key: string): string[] {
  const symbols = key.match(/^[⌘⌥⌃⇧]+/u)?.[0];
  if (symbols) {
    const rest = key.slice(symbols.length).trim().replace(/^\+\s*(?=.)/u, "");
    return rest ? [...symbols, rest] : [...symbols];
  }
  const prefix = key.match(/^(?:(?:Ctrl|Control|Alt|Option|Shift|Meta|Cmd|Command)\s*\+\s*)+(?=.)/iu)?.[0];
  if (!prefix) return [key];
  return [...prefix.split(/\s*\+\s*/u).slice(0, -1), key.slice(prefix.length)];
}

/**
 * Expands ambiguous key symbols without guessing the host platform.
 * @param keys - Explicit key sequence supplied by the host.
 * @returns A readable shortcut name, replaceable through the label prop.
 */
export function keyLabel(keys: readonly string[]): string {
  return keys.flatMap(expandKey).map(key => keyNames[key] ?? key).join(" + ");
}

/**
 * Writes a shortcut as one inline chord for menus and tooltips.
 * @param keys - Explicit key sequence supplied by the host.
 * @returns A consistently separated shortcut for keycaps, tooltips and menu rows.
 */
export function chordText(keys: readonly string[]): string {
  return keys.flatMap(expandKey).join(" + ");
}
