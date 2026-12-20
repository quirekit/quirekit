/** @param parts - Recipe classes and optional modifiers. @returns Non-empty classes in caller order. */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
