import { matrixWidth } from "../decode/arrays";
import { child, childrenOf, tagOf } from "../decode/nodes";
import type { OmmlElement } from "../types";
import { element } from "../xml/build";

/** Properties of each container in schema order; a leading `*` marks details that LaTeX does not show. */
const schemas: Readonly<Record<string, readonly string[]>> = {
  "m:fPr": ["m:type"],
  "m:radPr": ["m:degHide"],
  "m:naryPr": ["m:chr", "m:limLoc", "*m:grow", "m:subHide", "m:supHide"],
  "m:dPr": ["m:begChr", "m:sepChr", "m:endChr", "*m:grow", "*m:shp"],
  "m:accPr": ["m:chr"],
  "m:barPr": ["m:pos"],
  "m:groupChrPr": ["m:chr", "m:pos", "m:vertJc"],
  "m:borderBoxPr": ["m:hideTop", "m:hideBot", "m:hideLeft", "m:hideRight", "m:strikeH", "m:strikeV", "m:strikeBLTR", "m:strikeTLBR"],
  "m:phantPr": ["m:show", "m:zeroWid", "m:zeroAsc", "m:zeroDesc", "*m:transp"],
  "m:mPr": ["m:baseJc", "*m:plcHide", "*m:rSpRule", "*m:cGpRule", "*m:rSp", "*m:cSp", "*m:cGp", "m:mcs"],
  "m:eqArrPr": ["m:baseJc", "m:maxDist", "*m:objDist", "*m:rSpRule", "*m:rSp"],
  "m:sSubSupPr": ["*m:alnScr"]
};

/**
 * Lists property containers to try for an edited structure, from the most to the least of the original kept.
 * @param before - Original structure.
 * @param after - Encoded structure.
 * @returns Containers for the merged structure; the caller keeps the first one that reads as the edited formula.
 */
export function propertyCandidates(before: OmmlElement, after: OmmlElement): readonly OmmlElement[] {
  const tag = `${tagOf(after)!}Pr`;
  const original = child(before, `${tagOf(before)!}Pr`), encoded = child(after, tag) ?? element(tag);
  if (original === undefined) return [encoded];
  const control = childrenOf(original).filter(item => tagOf(item) === "m:ctrlPr");
  const pick = (container: OmmlElement, name: string) => childrenOf(container).filter(item => tagOf(item) === name);
  const schema = schemas[tag] ?? [];
  const mixed = schema.flatMap(name => name.startsWith("*") ? pick(original, name.slice(1)) : pick(encoded, name));
  const own = childrenOf(encoded).filter(item => tagOf(item) !== "m:ctrlPr");
  // Column groups describe a fixed number of columns, and `alnScr` needs both scripts.
  const fits = tagOf(before) === tagOf(after) && (tag !== "m:mPr" || matrixWidth(before) === matrixWidth(after));
  const kept = fits ? [original] : [];
  return [...kept, element(tag, [...mixed, ...control]), element(tag, [...own, ...control])];
}
