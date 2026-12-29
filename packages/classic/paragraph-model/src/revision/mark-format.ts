/** What a decision on the formatting of a paragraph mark does. */
export type WordParagraphMarkFormatVerdict = "accept" | "reject";

/**
 * Settles a change to the text formatting of a paragraph mark, kept in the `w:rPr` the paragraph's properties keep from
 * the file: accepting keeps the current properties and takes the `w:rPrChange` away; rejecting puts the former
 * properties back, keeping the insertion or deletion of the mark itself, which is a change of its own.
 *
 * @param value - The paragraph's `wordParagraph` attribute.
 * @param verdict - The decision.
 * @returns The attribute with the change settled, or the value as it is when it keeps no such properties.
 */
export function settleParagraphMarkFormat(value: unknown, verdict: WordParagraphMarkFormatVerdict): unknown {
  const paragraph = record(value), preservation = record(paragraph?.preservation), kept = record(preservation?.litAstAttrs);
  if (paragraph === undefined || preservation === undefined || kept === undefined) return value;
  const attrs: Record<string, unknown> = { ...kept };
  delete attrs.markFormatRevision;
  const properties = record(kept._markRPr);
  if (properties !== undefined) attrs._markRPr = settleRunProperties(properties, verdict);
  return { ...paragraph, preservation: { ...preservation, litAstAttrs: attrs } };
}

/**
 * @param value - A paragraph's `wordParagraph` attribute.
 * @returns The text formatting of its mark now, as marks in the form the paragraph's properties keep from the file.
 */
export function paragraphMarkFormatting(value: unknown): unknown {
  const kept = record(record(record(value)?.preservation)?.litAstAttrs);
  return kept?.paragraphMarkMarks ?? record(kept?.markFormatRevision)?.after;
}

/**
 * @param raw - A `w:rPr` element in preserve-order form.
 * @param verdict - The decision.
 * @returns A copy without its `w:rPrChange`: on rejection, the former properties with the mark's own records.
 */
function settleRunProperties(raw: Readonly<Record<string, unknown>>, verdict: WordParagraphMarkFormatVerdict): Readonly<Record<string, unknown>> {
  const children = Array.isArray(raw["w:rPr"]) ? raw["w:rPr"] as readonly unknown[] : [];
  const change = children.find(child => record(child)?.["w:rPrChange"] !== undefined);
  const rest = children.filter(child => child !== change);
  if (verdict === "accept" || change === undefined) return { ...raw, "w:rPr": copy(rest) };
  const inside = record(change)?.["w:rPrChange"];
  const former = Array.isArray(inside) ? inside.map(record).find(entry => entry?.["w:rPr"] !== undefined) : undefined;
  const formerChildren = Array.isArray(former?.["w:rPr"]) ? former["w:rPr"] as readonly unknown[] : [];
  const ownRecords = rest.filter(child => ["w:ins", "w:del", "w:moveFrom", "w:moveTo"].some(name => record(child)?.[name] !== undefined));
  return { ...raw, "w:rPr": copy([...formerChildren, ...ownRecords]) };
}

/** @param value - Any value. @returns It as a plain object, or undefined. */
function record(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Readonly<Record<string, unknown>> : undefined;
}

/** @param values - Children in preserve-order form. @returns A deep copy, detached from the document. */
function copy(values: readonly unknown[]): unknown[] {
  return JSON.parse(JSON.stringify(values)) as unknown[];
}
