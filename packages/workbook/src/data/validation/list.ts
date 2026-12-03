import type { WorkbookValue } from "../../model/types";
import type { WorkbookListValidationDefinition } from "./types";

const palette = ["#F3C0C2", "#FAD7B9", "#F8E9BA", "#C2E5C1", "#B9E6E0", "#C0CDF0", "#D5C4EA", "#EEC3DA"] as const;

/** @param value - Typed dropdown value. @returns Its unambiguous spreadsheet label. */
export function workbookListLabel(value: WorkbookValue): string {
  return typeof value === "boolean" ? value ? "TRUE" : "FALSE" : String(value);
}

/** @param value - List entry or proposed value. @returns A typed key with case-insensitive text. */
export function workbookListValueKey(value: WorkbookValue): WorkbookValue {
  return typeof value === "string" ? value.toUpperCase() : value;
}

/** @param value - Committed value. @param multiple - Whether commas separate labels.
 * @param limit - Optional visible-label budget. @returns Labels in selection order. */
export function workbookListSelections(value: WorkbookValue | null, multiple = false, limit?: number): string[] {
  if (value === null || value === "") return [];
  const label = workbookListLabel(value);
  return multiple ? label.split(",", limit) : [label];
}

/** @param rule - Published dropdown. @returns A shared label color lookup, or undefined for an uncolored list. */
export function workbookListColors(rule: WorkbookListValidationDefinition) {
  if (rule.optionColors === undefined) return;
  const overrides = new Map<string, string>();
  if (rule.source.kind === "options") {
    const seen = new Set<string>();
    rule.source.values.forEach((label, index) => {
      const key = label.toUpperCase();
      if (seen.has(key)) return;
      seen.add(key);
      const color = rule.optionColors?.[index];
      if (color) overrides.set(key, color);
    });
  }
  /** @param label - Visible option text. @returns Opaque RGB, stable across source and selection reordering. */
  return (label: string): string => {
    const key = label.toUpperCase();
    const override = overrides.get(key);
    if (override) return override;
    let hash = 0;
    for (const character of key) hash = Math.imul(hash, 31) + character.codePointAt(0)!;
    return palette[(hash >>> 0) % palette.length]!;
  };
}
