/**
 * Normalizes stored paragraph formatting to its sparse form.
 *
 * Every reader treats a missing member like an explicit `null`, so `null`
 * members are dropped. Objects themselves stay, because an empty sub-record can
 * resolve differently from a missing one. `preservation` is kept verbatim: a
 * `null` snapshot there means "the source had none", not "no snapshot". Values
 * are never rebuilt through resolution, which would drop untyped members that
 * export still reads.
 *
 * @param value - Stored or freshly computed `wordParagraph` attribute.
 * @returns The same value when it is not a record, otherwise a sparse copy.
 */
export function normalizeWordParagraphFormatting(value: unknown): unknown {
  if (!isPlainRecord(value)) return value;
  const result: Record<string, unknown> = {};
  for (const [key, member] of Object.entries(value)) {
    if (member === null) continue;
    result[key] = key === "preservation" ? member : withoutNullMembers(member);
  }
  return result;
}

/**
 * @param value - Nested formatting member.
 * @returns Records copied without `null` members at any depth; other values unchanged.
 */
function withoutNullMembers(value: unknown): unknown {
  if (!isPlainRecord(value)) return value;
  const result: Record<string, unknown> = {};
  for (const [key, member] of Object.entries(value)) {
    if (member !== null) result[key] = withoutNullMembers(member);
  }
  return result;
}

/**
 * @param value - Candidate value.
 * @returns Whether it is a non-array object.
 */
function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
