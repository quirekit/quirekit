/**
 * Produces a key independent of object property order for a JSON workbook edit.
 * @param input - Source request.
 * @returns Serialized invocation identity.
 */
export function workbookEditFingerprint(input: unknown): string {
  return JSON.stringify(input, (_name, value: unknown) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left < right ? -1 : left === right ? 0 : 1));
  });
}
