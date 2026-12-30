import type { VersionRecord } from "../protocol/types";

/** Names shown before the rest are counted. */
const shown = 3;

/**
 * Names the people behind a version for a list: who saved it, then whoever changed the document for it.
 * @param record - Version.
 * @param locale - Language of the list.
 * @returns The first names and how many follow, or an empty text when nobody is known.
 */
export function versionPeople(record: Pick<VersionRecord, "actor" | "contributors">, locale: string): string {
  const people = new Map<string, string>();
  for (const actor of [...record.actor ? [record.actor] : [], ...record.contributors ?? []]) people.set(actor.id, actor.name ?? actor.id);
  const names = [...people.values()], rest = names.length - shown;
  const list = new Intl.ListFormat(locale, { type: "conjunction" }).format(names.slice(0, shown));
  return rest > 0 ? `${list} +${rest}` : list;
}
