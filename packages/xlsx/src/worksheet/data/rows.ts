import { SaxesParser } from "saxes";
import { isTrue, spreadNs } from "../../opc/xml";

const batchCharacters = 256 * 1024;
const maximumHeaderCharacters = 64 * 1024;
const wholeSheet = new Error("The worksheet needs its complete native data tree.");

/** @param xml - Checked original worksheet XML.
 * @returns Native row batch boundaries, when no reader needs to revisit the entire sheetData tree. */
export function indexXlsxWorksheetRowBatches(xml: string) {
  const parser = new SaxesParser({ xmlns: true });
  let depth = 0;
  let rootName = "", dataName = "";
  let rootEnd = 0, dataOpen = 0, dataBegin = 0, dataEnd = 0;
  let batchStart = 0, insideData = false;
  const batchEnds: number[] = [];

  // Source offsets come from the XML parser. Rebuilding both opening tags preserves the row namespace context.
  parser.on("opentag", tag => {
    depth++;
    if (tag.local === "parsererror") throw wholeSheet;
    if (depth === 1) {
      if (tag.uri !== spreadNs || tag.local !== "worksheet") throw wholeSheet;
      rootName = tag.name;
      rootEnd = parser.position;
    } else if (depth === 2) {
      if (tag.local === "autoFilter" || tag.local === "tableParts"
        || tag.local === "sheetPr" && isTrue(tag.attributes.filterMode?.value)) throw wholeSheet;
      if (tag.local !== "sheetData") return;
      if (dataName || tag.uri !== spreadNs || tag.isSelfClosing) throw wholeSheet;
      dataName = tag.name;
      insideData = true;
      dataBegin = batchStart = parser.position;
      dataOpen = xml.lastIndexOf("<", dataBegin - 1);
      if (dataOpen < rootEnd || rootEnd + dataBegin - dataOpen > maximumHeaderCharacters) throw wholeSheet;
    } else if (insideData) {
      // Outline and shared formula readers require sibling records that can cross a batch boundary.
      if (depth === 3 && (tag.local !== "row" || tag.uri !== spreadNs || tag.attributes.outlineLevel
        || isTrue(tag.attributes.collapsed?.value))) throw wholeSheet;
      if (depth === 5 && tag.local === "f" && tag.attributes.t?.value === "shared") throw wholeSheet;
    }
  });
  parser.on("closetag", () => {
    if (insideData && depth === 3 && parser.position - batchStart >= batchCharacters) {
      batchStart = parser.position;
      batchEnds.push(batchStart);
    } else if (insideData && depth === 2) {
      insideData = false;
      dataEnd = xml.lastIndexOf("<", parser.position - 1);
      if (batchStart < dataEnd) batchEnds.push(dataEnd);
    }
    depth--;
  });
  try { parser.write(xml).close(); }
  catch { return; }
  if (batchEnds.length < 2) return;
  return { dataBegin, dataEnd, batchEnds,
    prefix: xml.slice(0, rootEnd) + xml.slice(dataOpen, dataBegin), suffix: `</${dataName}></${rootName}>` };
}
