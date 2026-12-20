/**
 * Rejects ambiguous option identities before rendering interactive controls.
 * @param items - Ordered options shared by the host and rendered controls.
 */
export function assertChoiceValues(items: readonly { readonly value: string }[]): void {
  const values = new Set<string>();
  for (const item of items) {
    if (typeof item.value !== "string" || !item.value || values.has(item.value)) throw new Error(`Choice values must be non-empty and unique: ${item.value}`);
    values.add(item.value);
  }
}
