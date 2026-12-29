import type { OmmlElement } from "../types";
import { child, childrenOf, tagOf, toggle } from "../decode/nodes";
import type { OmmlChildren } from "./types";

/** Elements without width: ranges, revisions of removed text, proofing and layout hints. */
const marks = new Set([
  "w:del", "w:moveFrom", "w:bookmarkStart", "w:bookmarkEnd", "w:proofErr", "w:permStart", "w:permEnd",
  "w:commentRangeStart", "w:commentRangeEnd", "w:commentReference", "w:annotationRef",
  "w:moveFromRangeStart", "w:moveFromRangeEnd", "w:moveToRangeStart", "w:moveToRangeEnd",
  "w:br", "w:cr", "w:lastRenderedPageBreak", "w:softHyphen", "w:noBreakHyphen", "w:tab",
  "w:fldChar", "w:instrText", "w:delText", "w:delInstrText"
]);

/** Containers whose content reads as if they were not there. */
const containers = new Set(["w:ins", "w:moveTo", "w:hyperlink", "w:smartTag", "w:customXml", "w:fldSimple", "w:dir", "w:bdo", "m:oMath"]);

/**
 * Reports whether an element takes no place in the formula.
 * @param tag - Element tag.
 * @returns Whether it is kept beside its neighbours without appearing in LaTeX.
 */
export function isMark(tag: string): boolean {
  return marks.has(tag) || /^w:customXml\w*Range(?:Start|End)$/u.test(tag);
}

/**
 * Finds the element whose children are the content of a transparent wrapper.
 * @param node - Candidate wrapper.
 * @returns The wrapper itself, its content child, or undefined when the element is not transparent.
 */
function contentOwner(node: OmmlElement): OmmlElement | undefined {
  const tag = tagOf(node)!;
  if (containers.has(tag)) return node;
  if (tag === "w:sdt") return child(node, "w:sdtContent");
  if (tag === "m:box") return child(node, "m:e");
  if (tag === "m:borderBox") {
    // A frame without sides or strikes draws nothing.
    const frame = child(node, "m:borderBoxPr");
    const drawn = ["m:hideTop", "m:hideBot", "m:hideLeft", "m:hideRight"].some(name => toggle(frame, name) !== true)
      || ["m:strikeH", "m:strikeV", "m:strikeBLTR", "m:strikeTLBR"].some(name => toggle(frame, name) === true);
    return drawn ? undefined : child(node, "m:e");
  }
  if (tag !== "m:phant") return undefined;
  // A phantom that shows its content at full size only marks it.
  const properties = child(node, "m:phantPr");
  const on = (name: string, fallback: boolean): boolean => toggle(properties, name) ?? fallback;
  return on("m:show", true) && !on("m:zeroWid", false) && !on("m:zeroAsc", false) && !on("m:zeroDesc", false) ? child(node, "m:e") : undefined;
}

/**
 * Reports whether a child belongs to the wrapper rather than to its content.
 * @param node - Child element.
 * @returns Whether it is a property container.
 */
function isWrapperProperty(node: OmmlElement): boolean {
  return /Pr$/u.test(tagOf(node) ?? "");
}

/**
 * Reads the content of a transparent wrapper.
 * @param node - Candidate wrapper.
 * @returns Content children, or undefined when the element is not transparent.
 */
export function wrapperContent(node: OmmlElement): OmmlChildren | undefined {
  const owner = contentOwner(node);
  return owner === undefined ? undefined : childrenOf(owner).filter(item => tagOf(item) !== undefined && !isWrapperProperty(item as OmmlElement));
}

/**
 * Rebuilds a transparent wrapper around new content.
 * @param node - Original wrapper.
 * @param content - New content children.
 * @returns Wrapper with its own properties and attributes unchanged.
 */
export function withWrapperContent(node: OmmlElement, content: OmmlChildren): OmmlElement {
  const owner = contentOwner(node)!;
  const own = childrenOf(owner).filter(item => tagOf(item) !== undefined && isWrapperProperty(item as OmmlElement));
  const closing = own.filter(item => tagOf(item) === "m:ctrlPr");
  const rebuilt = { ...owner, [tagOf(owner)!]: [...own.filter(item => !closing.includes(item)), ...content, ...closing] } as OmmlElement;
  if (owner === node) return rebuilt;
  return { ...node, [tagOf(node)!]: childrenOf(node).map(item => item === owner ? rebuilt : item) } as OmmlElement;
}

/** Structures the decoder can read; everything else is kept as one object. */
const structures = new Set([
  "m:f", "m:rad", "m:sSub", "m:sSup", "m:sSubSup", "m:sPre", "m:nary", "m:d", "m:func", "m:limLow", "m:limUpp",
  "m:acc", "m:bar", "m:groupChr", "m:m", "m:eqArr", "m:borderBox", "m:phant"
]);

/**
 * Reports whether an element is a structure with readable content.
 * @param tag - Element tag.
 * @returns Whether the decoder reads its slots.
 */
export function isStructure(tag: string): boolean {
  return structures.has(tag);
}
