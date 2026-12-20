import type { QuireKitPaginationLayoutItem } from "./types";

const navigationParts = new Set(["first", "previous", "pages", "compact", "next", "last"]);
const layoutParts = new Set([...navigationParts, "summary", "range", "pageSize", "jumper", "spacer"]);

/**
 * Keep navigation controls together while preserving the host's order and one instance of each part.
 * @param layout - Requested sequence of controls.
 * @returns Adjacent groups, one per layout container.
 */
export function groupPaginationLayout(layout: readonly QuireKitPaginationLayoutItem[]): QuireKitPaginationLayoutItem[][] {
  const groups: QuireKitPaginationLayoutItem[][] = [];
  const parts = [...new Set(layout)];
  for (const [index, part] of parts.entries()) {
    if (!layoutParts.has(part)) continue;
    const previous = groups.at(-1);
    // A range between arrows replaces the compact page counter and shares its touch spacing.
    const counter = part === "range" && parts[index - 1] === "previous" && parts[index + 1] === "next";
    if ((counter || navigationParts.has(part)) && previous && navigationParts.has(previous[0]!)) previous.push(part);
    else groups.push([part]);
  }
  return groups;
}

/**
 * Keep the active size visible even when the host replaces the choices.
 * @param options - Candidate page sizes.
 * @param pageSize - Active size.
 * @param label - Localized option label.
 * @returns Valid page size options in ascending order.
 */
export function paginationSizeItems(options: readonly number[], pageSize: number, label: (size: number) => string) {
  return [...new Set([...options, pageSize])]
    .filter(value => Number.isSafeInteger(value) && value > 0)
    .sort((a, b) => a - b)
    .map(value => ({ value: String(value), label: label(value) }));
}

/**
 * Size the field from the committed page count, keeping it stable during input.
 * @param totalPages - Page count for this result set.
 * @returns CSS width including inline padding and borders.
 */
export function paginationJumpWidth(totalPages: number): string {
  const digits = Math.max(2, String(totalPages).length);
  return `max(var(--qk-control-large), calc(${digits}ch + 2 * var(--qk-space-inline) + 2 * var(--qk-border-width-default)))`;
}

/**
 * Commit complete page numbers only, limiting valid integers to the available range.
 * @param draft - User input at blur or Enter.
 * @param page - Last committed page.
 * @param totalPages - Page count for this result set.
 * @returns Target page, or the last committed page if the draft is invalid.
 */
export function resolvePaginationJump(draft: string, page: number, totalPages: number): number {
  const value = Number(draft.trim());
  return draft.trim() && Number.isSafeInteger(value)
    ? Math.max(1, Math.min(value, Math.max(1, totalPages))) : page;
}
