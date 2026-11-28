import { OFDSourceDocument } from "../../preservation/source";
import type { OFDSignatureVerifyOptions } from "../../security/verification/types";
import { inspectOFDMedicalDocument } from "../inspect";
import type { OFDMedicalSearchHit } from "./types";

/**
 * Searches authenticated paper and annotations, returning anchors on that exact physical edition.
 * @param bytes - Received original.
 * @param query - Unicode word or phrase.
 * @param policy - Receiver's trust policy.
 * @returns Edition identity, SM3 and matching anchors, including searchable invisible OCR text.
 */
export async function searchOFDMedicalDocument(bytes: Uint8Array, query: string, policy: OFDSignatureVerifyOptions) {
  const original = new Uint8Array(bytes),
    inspection = await inspectOFDMedicalDocument(original, policy);
  if (inspection.status !== "verified" || !inspection.identity) throw new Error("请先核验病历与机构身份。");
  if (!query.trim()) throw new Error("请输入检索词。");
  const source = OFDSourceDocument.open(original),
    hits: OFDMedicalSearchHit[] = [];
  const contains = (value: string) =>
    value.normalize("NFKC").toLowerCase().includes(query.normalize("NFKC").toLowerCase());
  for (const object of source.objects) {
    const text = object.text?.codes.map((code) => code.text).join("");
    if (text && contains(text))
      hits.push({ kind: "paper", id: object.id, pageId: object.pageId, boundary: object.boundary, text });
  }
  for (const note of source.readAnnotations("Doc_0/Document.xml")) {
    const text = [note.remark, note.creator, ...Object.values(note.parameters)].filter(Boolean).join(" ");
    if (note.boundary && contains(text))
      hits.push({ kind: "annotation", id: note.id, pageId: note.pageId, boundary: note.boundary, text });
  }
  return { identity: inspection.identity, digest: inspection.digest, hits };
}
