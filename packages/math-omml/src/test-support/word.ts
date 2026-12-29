import { readFileSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";
import type { OmmlElement, OmmlNode } from "../types";
import { serializeOmml } from "../xml/serialize";

const samples = new URL("../../../math/test-support/word/automation/", import.meta.url);
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", preserveOrder: true, trimValues: false, parseTagValue: false });

/**
 * Lists the formulas of one Word sample file in document order.
 * @param file - Sample file name.
 * @returns Formula elements.
 */
export function sampleFormulas(file: string): OmmlElement[] {
  const found: OmmlElement[] = [];
  const walk = (nodes: readonly OmmlNode[]): void => {
    for (const node of nodes) {
      const tag = Object.keys(node).find(key => key !== ":@");
      if (tag === undefined || tag === "#text") continue;
      if (tag === "m:oMathPara" || tag === "m:oMath") found.push(node as OmmlElement);
      else walk((node as Record<string, readonly OmmlNode[]>)[tag]!);
    }
  };
  walk(parser.parse(readFileSync(new URL(file, samples), "utf8")) as OmmlNode[]);
  return found;
}

/**
 * Reads formula content written in a test.
 * @param xml - Children of `m:oMath`, or a complete `m:oMathPara`.
 * @returns Formula element.
 */
export function formula(xml: string): OmmlElement {
  return parser.parse(xml.startsWith("<m:oMathPara") ? xml : `<m:oMath>${xml}</m:oMath>`)[0] as OmmlElement;
}

/**
 * Writes the children of a formula for comparison.
 * @param element - Formula element.
 * @returns XML without the routine font binding.
 */
export function content(element: OmmlElement): string {
  return serializeOmml(element).replace(/ xmlns:\w+="[^"]*"/gu, "").replaceAll('<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr>', "")
    .replaceAll("<m:ctrlPr></m:ctrlPr>", "").replaceAll("<m:ctrlPr/>", "").replace(/^<m:oMath>|<\/m:oMath>$/gu, "");
}
