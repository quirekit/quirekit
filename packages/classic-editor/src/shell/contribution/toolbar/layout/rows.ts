import type { QuireKitMenuEntry } from "@quirekit/ui/shared";

/**
 * Lists chosen rows of a menu without its groups and separators.
 * @param entries - Menu level.
 * @param keep - Whether a row is wanted.
 * @param skip - Groups that are shown elsewhere as a whole.
 * @returns Rows in their own order.
 */
export function pickMenuRows(entries: readonly QuireKitMenuEntry[] | undefined, keep: (value: string) => boolean,
  skip?: ReadonlySet<string>): readonly QuireKitMenuEntry[] {
  return (entries ?? []).flatMap(entry => {
    if (entry.kind === "separator" || skip?.has(entry.value) && entry.children) return [];
    if (entry.kind === "group") return pickMenuRows(entry.children, keep, skip);
    return keep(entry.value) ? [entry] : [];
  });
}

/** @param entries - Menu level. @param value - Row or group identity. @returns The row at any depth. */
export function findMenuRow(entries: readonly QuireKitMenuEntry[] | undefined, value: string): QuireKitMenuEntry | undefined {
  for (const entry of entries ?? []) {
    const found = entry.value === value ? entry : findMenuRow(entry.children, value);
    if (found) return found;
  }
  return undefined;
}
