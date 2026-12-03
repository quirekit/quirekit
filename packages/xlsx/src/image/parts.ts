import { strToU8 } from "fflate";
import { relationshipNs, spreadNs } from "../opc/xml";
import { encodeXlsxText } from "../worksheet/text";
import { xlsxImageMetadataExtension, xlsxImageMetadataName, xlsxRichValueNs, xlsxRichValueRelationNs } from "./native";
import type { XlsxCellImageValue } from "./types";

/** @param count - Number of image metadata records. @returns Worksheet value metadata with one-based vm references. */
export function xlsxImageMetadata(count: number): Uint8Array {
  const records = Array.from({ length: count }, (_, index) => index);
  const future = records.map(index =>
    '<bk><extLst><ext uri="' + xlsxImageMetadataExtension + '"><xlrd:rvb i="' + index + '"/></ext></extLst></bk>').join("");
  const values = records.map(index => '<bk><rc t="1" v="' + index + '"/></bk>').join("");
  return strToU8('<metadata xmlns="' + spreadNs + '" xmlns:xlrd="' + xlsxRichValueNs + '">'
    + '<metadataTypes count="1"><metadataType name="' + xlsxImageMetadataName + '" minSupportedVersion="120000"'
    + ' copy="1" pasteAll="1" pasteValues="1" merge="1" splitFirst="1" rowColShift="1" clearFormats="1" clearComments="1" assign="1" coerce="1"/></metadataTypes>'
    + '<futureMetadata name="' + xlsxImageMetadataName + '" count="' + count + '">' + future + '</futureMetadata>'
    + '<valueMetadata count="' + count + '">' + values + '</valueMetadata></metadata>');
}

/** @returns Structures for local images with and without alternative text. */
export function xlsxImageStructures(): Uint8Array {
  const common = '<k n="_rvRel:LocalImageIdentifier" t="i"/><k n="CalcOrigin" t="i"/>';
  return strToU8('<rvStructures xmlns="' + xlsxRichValueNs + '" count="2"><s t="_localImage">' + common + '</s><s t="_localImage">'
    + common + '<k n="Text" t="s"/></s></rvStructures>');
}

/** @param records - Ordered image values as referenced by metadata. @returns Native local image rich value payload. */
export function xlsxImageValues(records: readonly XlsxCellImageValue[]): Uint8Array {
  const values = records.map(({ media, alt }) => {
    const text = alt ? '<v>' + xmlText(encodeXlsxText(alt)) + '</v>' : "";
    return '<rv s="' + (alt ? 1 : 0) + '"><v>' + media + '</v><v>5</v>' + text + '</rv>';
  });
  return strToU8('<rvData xmlns="' + xlsxRichValueNs + '" count="' + records.length + '">' + values.join("") + '</rvData>');
}

/** @param ids - Media relationship IDs in their zero-based reference order. @returns Native rich value relationship list. */
export function xlsxImageRelations(ids: readonly string[]): Uint8Array {
  return strToU8('<richValueRels xmlns="' + xlsxRichValueRelationNs + '" xmlns:r="' + relationshipNs + '">'
    + ids.map(id => '<rel r:id="' + id + '"/>').join("") + '</richValueRels>');
}

/** @param text - Alternative text with SpreadsheetML escapes already applied. @returns XML body text. */
function xmlText(text: string): string {
  return text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");
}
