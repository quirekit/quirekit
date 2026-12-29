import { DocAttrStep, type Node as PMNode, type Step } from "@quirekit/pm";
import { recordsOf, registryOf } from "./place";
import type { WordResourceRecord, WordResourceReference, WordResourceTable } from "./types";

/**
 * Finds the records a step changes in a registry, such as the data of a chart.
 * @param step - Step.
 * @param doc - Document before it.
 * @param table - Declared resources.
 * @returns The changed records; empty when the step does anything else too, such as removing a record, or changes one that
 *   other records hold.
 */
export function changedWordResources(step: Step, doc: PMNode, table: WordResourceTable): readonly WordResourceReference[] {
  if (!(step instanceof DocAttrStep)) return [];
  const changed: WordResourceReference[] = [];
  const fields = new Set<string>();
  let before: WordResourceRecord = {}, after: WordResourceRecord = {};
  for (const resource of table.resources) {
    const place = registryOf(resource);
    if (place?.attribute !== step.attr) continue;
    before = place.read(doc.attrs[step.attr]) as WordResourceRecord;
    after = place.read(step.value) as WordResourceRecord;
    fields.add(place.field);
    const next = new Map(recordsOf(after, place));
    for (const [id, record] of recordsOf(before, place)) {
      if (!next.has(id)) return [];
      if (same(record, next.get(id))) continue;
      if (table.resources.some(({ holds }) => holds?.some(hold => "resource" in hold && hold.resource === resource.name))) return [];
      changed.push({ resource, id });
    }
  }
  const others = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(name => !fields.has(name));
  return others.every(name => same(before[name], after[name])) ? changed : [];
}

/** @param left - JSON value. @param right - JSON value. @returns Whether they are the same. */
function same(left: unknown, right: unknown): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
