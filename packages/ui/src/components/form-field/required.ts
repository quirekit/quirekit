/** @param value - Draft field. @returns Whether a required constraint fails. */
export function missingFormValue(value: unknown): boolean {
  return value == null || value === false || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && !value.length);
}
