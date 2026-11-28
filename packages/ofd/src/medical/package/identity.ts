import { sm3 } from "../../security/algorithms/sm3";
import { ofdXmlElement as element, renderOFDXmlDocument } from "../../xml";
import { ofdNamespace, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDMedicalIdentity } from "../types";

const keys = [
  "documentId",
  "patientId",
  "encounterId",
  "institutionId",
  "revision",
  "title",
  "documentCode",
  "author",
  "createdAt",
  "modifiedAt",
  "confidentiality"
] as const;
const prefix = "Medical.";

/**
 * @param bytes - Exact payload.
 * @returns Lowercase hexadecimal SM3 digest.
 */
export function medicalDigest(bytes: Uint8Array): string {
  return Array.from(sm3(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * @param value - Untrusted metadata.
 * @returns Whether it is nonempty XML 1.0 character data.
 */
export function medicalText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    !!value.trim() &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|\p{Surrogate}/u.test(value)
  );
}

/**
 * @param value - Time as supplied by a host.
 * @returns Whether it identifies a valid date and unambiguous instant.
 */
export function medicalInstant(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u.exec(value);
  if (!match || Number(value.slice(11, 13)) > 23 || !Number.isFinite(Date.parse(value))) return false;
  const date = new Date(match[1] + "-" + match[2] + "-" + match[3] + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value.slice(0, 10);
}

/**
 * @param data - Host clinical identity.
 * @returns An independent validated snapshot.
 */
export function copyMedicalIdentity(data: OFDMedicalIdentity): OFDMedicalIdentity {
  for (const key of keys) if (!medicalText(data?.[key])) throw new Error("病历著录缺少有效的 " + key);
  if (!Array.isArray(data.keywords) || !data.keywords.length || !data.keywords.every(medicalText))
    throw new Error("缺少有效的病历关键词。");
  if (
    !medicalInstant(data.createdAt) ||
    !medicalInstant(data.modifiedAt) ||
    Date.parse(data.createdAt) > Date.parse(data.modifiedAt)
  ) {
    throw new Error("病历创建及修订时间须包含时区并按时间排序。");
  }
  return Object.freeze({
    documentId: data.documentId,
    patientId: data.patientId,
    encounterId: data.encounterId,
    institutionId: data.institutionId,
    revision: data.revision,
    title: data.title,
    documentCode: data.documentCode,
    author: data.author,
    createdAt: data.createdAt,
    modifiedAt: data.modifiedAt,
    confidentiality: data.confidentiality,
    keywords: Object.freeze([...data.keywords])
  });
}

/**
 * @param identity - Validated revision.
 * @param fileId - Physical edition ID.
 * @returns The single medical DocBody entry.
 */
export function medicalRoot(identity: OFDMedicalIdentity, fileId: string): string {
  const info = element("ofd:DocInfo", {}, [
    element("ofd:DocID", {}, [fileId]),
    element("ofd:Title", {}, [identity.title]),
    element("ofd:Author", {}, [identity.author]),
    element("ofd:CreationDate", {}, [identity.createdAt.slice(0, 10)]),
    element("ofd:ModDate", {}, [identity.modifiedAt.slice(0, 10)]),
    element(
      "ofd:Keywords",
      {},
      identity.keywords.map((word) => element("ofd:Keyword", {}, [word]))
    ),
    element("ofd:Creator", {}, ["QuireKit"]),
    element(
      "ofd:CustomDatas",
      {},
      keys.map((key) => element("ofd:CustomData", { Name: prefix + key }, [identity[key]]))
    )
  ]);
  return renderOFDXmlDocument(
    element("ofd:OFD", { "xmlns:ofd": ofdNamespace, Version: "1.0", DocType: "OFD-H" }, [
      element("ofd:DocBody", {}, [
        info,
        element("ofd:DocRoot", {}, ["Doc_0/Document.xml"]),
        element("ofd:Signatures", {}, ["Doc_0/Signs/Signatures.xml"])
      ])
    ])
  );
}

/**
 * @param body - One DocBody.
 * @returns Recognized, validated clinical identity, if expressed in this convention.
 */
export function readMedicalIdentity(body: SourceElement): OFDMedicalIdentity | undefined {
  const info = sourceChild(body, "DocInfo"),
    custom = info && sourceChild(info, "CustomDatas");
  if (!info || !custom) return;
  const data = Object.create(null) as Record<string, string>;
  for (const entry of sourceChildren(custom, "CustomData")) {
    const name = entry.attributes.get("Name")?.value;
    if (!name?.startsWith(prefix)) continue;
    const key = name.slice(prefix.length);
    if (Object.hasOwn(data, key)) throw new Error("病历著录重复：" + key);
    data[key] = entry.text;
  }
  if (!Object.keys(data).length) return;
  const words = sourceChild(info, "Keywords");
  return copyMedicalIdentity({
    ...data,
    keywords: words ? sourceChildren(words, "Keyword").map((word) => word.text) : []
  } as unknown as OFDMedicalIdentity);
}
