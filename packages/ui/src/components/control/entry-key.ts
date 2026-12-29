/**
 * Decorative dividers have no action identity and may reuse a neighboring command's value.
 * Reserve a position-based key for them and escape command path segments so grouped
 * controls and top-level commands cannot claim the same measurement.
 * @param item - Visible menu or toolbar contribution, with its original event value.
 * @param index - Position among visible siblings.
 * @returns A render key for both frameworks, independent from public action paths.
 */
export function controlEntryKey(item: { readonly value: string; readonly kind?: string | undefined }, index: number): string {
  if (item.kind === "separator") return `~s${index}`;
  return /[~/]/u.test(item.value) ? item.value.replaceAll("~", "~0").replaceAll("/", "~1") : item.value;
}
