/** @param text - Edited `key=value` lines; blank lines are ignored and a line without `=` is a key with empty text. @returns Properties, or null when empty. */
export function parseMindProperties(text: string): Record<string, string> | null {
  const entries = text.split("\n").map(line => line.trim()).filter(Boolean).map(line => {
    const at = line.indexOf("=");
    return at < 0 ? [line, ""] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  });
  return entries.length ? Object.fromEntries(entries) : null;
}

/** @param value - Topic properties. @returns One editable line per property in source order. */
export function formatMindProperties(value: Readonly<Record<string, string>> | null | undefined): string {
  return Object.entries(value ?? {}).map(([key,text]) => `${key}=${text}`).join("\n");
}
