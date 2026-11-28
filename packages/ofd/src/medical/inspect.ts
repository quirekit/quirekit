import { readSourceArchive, resolveSourceLocation } from "../preservation/archive";
import { OFDSourceDocument } from "../preservation/source";
import { parseSourceXml, sourceChild, sourceChildren } from "../preservation/xml/parse";
import { readSignatureDescription } from "../security/verification/description";
import { readOFDSignatureProtection } from "../security/verification/protection";
import { verifyOFDSignatures } from "../security/verification/verify";
import { oids } from "../security/algorithms/oids";
import type { OFDSignatureVerificationReport, OFDSignatureVerifyOptions } from "../security/verification/types";
import { verifyOFDPackage } from "../verification/verify";
import { readArchiveMembers } from "../preservation/archive-directory";
import { medicalImageFindings } from "./package/images";
import { medicalFontFindings } from "./package/resources";
import { medicalDigest, readMedicalIdentity } from "./package/identity";
import { medicalAnnotations, medicalDocument, medicalSignatures, medicalFirstPageBytes } from "./package/layout";
import type { OFDMedicalFinding, OFDMedicalIdentity, OFDMedicalInspection } from "./types";

/**
 * Opens and checks an H file without depending on the authoring session or modifying its bytes.
 * @param input - Issued or externally supplied file.
 * @param policy - Receiver's certificate trust policy.
 * @returns Structural and cryptographic findings, including checks awaiting external evidence.
 */
export async function inspectOFDMedicalDocument(
  input: Uint8Array,
  policy: OFDSignatureVerifyOptions = {}
): Promise<OFDMedicalInspection> {
  const bytes = new Uint8Array(input),
    findings: OFDMedicalFinding[] = [];
  const error = (code: string, message: string, path?: string): void => {
    findings.push({ code, level: "error", message, ...(path ? { path } : {}) });
  };
  let firstPageBytes: number | undefined;
  let identity: OFDMedicalIdentity | undefined;
  let signatures: OFDSignatureVerificationReport = { signatures: [] };
  try {
    const entries = readSourceArchive(bytes, {});
    const source = OFDSourceDocument.open(bytes);
    const outer = parseSourceXml(entries.get("OFD.xml")!, "OFD.xml").root;
    const bodies = sourceChildren(outer, "DocBody");
    if (source.documentType !== "OFD-H" || bodies.length !== 1 || source.pages[0]?.documentPath !== medicalDocument) {
      throw new Error("应为声明 OFD-H、位于 Doc_0 的单文档。");
    }
    const structure = verifyOFDPackage(bytes);
    for (const issue of structure.issues) error(issue.code, issue.message, issue.entryPath);
    for (const [path, entry] of readArchiveMembers(bytes))
      if (entry.size && /\.(xml|json|txt|csv)$/iu.test(path) && entry.method !== 8)
        error("compression", "可压缩的文本部件须使用 Deflate。", path);
    for (const message of medicalImageFindings(entries)) error("image", message);
    identity = readMedicalIdentity(bodies[0]!);
    if (!identity)
      findings.push({ code: "metadata-profile", level: "unverified", message: "外来医疗著录需要接收方解释并核对。" });
    firstPageBytes = medicalFirstPageBytes(bytes, entries);
    if (!firstPageBytes)
      findings.push({ code: "streaming", level: "unverified", message: "未确认首页及其资源的线性化顺序。" });
    const doc = parseSourceXml(entries.get(medicalDocument)!, medicalDocument).root;
    const annotationList = sourceChild(doc, "Annotations")?.text.trim();
    const signatureList = sourceChild(bodies[0]!, "Signatures")?.text.trim();
    const listPaths = new Set<string>();
    if (annotationList) listPaths.add(resolveSourceLocation(medicalDocument, annotationList));
    if (signatureList) listPaths.add(resolveSourceLocation("OFD.xml", signatureList));
    for (const [tag, directory] of [
      ["Attachments", "Attachs"],
      ["CustomTags", "Tags"],
      ["Annotations", "Annots"]
    ] as const) {
      const location = sourceChild(doc, tag)?.text.trim();
      if (!location) continue;
      const path = resolveSourceLocation(medicalDocument, location);
      if (!path.startsWith("Doc_0/" + directory + "/") || !entries.has(path))
        error("part-location", "医疗部件位置或引用错误：" + tag, path);
    }
    for (const file of source.attachments) {
      if (!file.path?.startsWith("Doc_0/Attachs/") || !file.present)
        error("attachment", "附件内容位置不正确或缺失：" + file.name, file.path);
    }
    for (const problem of medicalFontFindings(source)) error("font", problem);
    signatures = await verifyOFDSignatures(source, policy);
    if (!signatures.signatures.length) error("unsigned", "病历缺少有效的签名目录。", medicalSignatures);
    const protection = readOFDSignatureProtection(source);
    for (const signed of signatures.signatures) {
      if (signed.status === "modified" || signed.status === "invalid")
        error("signature-" + signed.status, signed.reason ?? "签名无效。", signed.signaturePath);
      else if (signed.certificate === "untrusted")
        error("untrusted-certificate", signed.reason ?? "机构证书未获接收方信任。", signed.signaturePath);
      else if (signed.status !== "valid" || signed.certificate !== "trusted")
        findings.push({
          code: "trust",
          level: "unverified",
          message: signed.reason ?? "签署人证书的信任或吊销状态待核验。",
          path: signed.signaturePath
        });
      const description = readSignatureDescription(source, signed.signaturePath);
      if (
        description.signatureMethod !== oids.sm2WithSm3 ||
        description.checkMethod !== oids.sm3 ||
        (signed.signatureAlgorithm && signed.signatureAlgorithm !== oids.sm2WithSm3)
      )
        error("algorithm", "当前医疗签发配置要求 SM2 和 SM3。", signed.signaturePath);
    }
    // The latest signature must cover even newly added files. An unsigned tail cannot inherit an earlier valid signature.
    const last = signatures.signatures.at(-1);
    if (last) {
      const covered = new Set(protection.find((item) => item.signaturePath === last.signaturePath)?.paths);
      const exclusions = new Set([...listPaths, last.signaturePath, last.signedValuePath]);
      for (const path of entries.keys())
        if (!path.endsWith("/") && !exclusions.has(path) && !covered.has(path))
          error("coverage", "签名未保护文件：" + path, path);
      const slot = /\/Sign_(\d+)\/Signature\.xml$/u.exec(last.signaturePath)?.[1];
      const history = entries.get("Doc_0/Annots/Signatures_" + slot + ".dat");
      if (
        identity &&
        (!history || medicalDigest(history) !== medicalDigest(entries.get(medicalSignatures) ?? new Uint8Array()))
      )
        error("signature-index", "签名清单与本次签发记录不符。", medicalSignatures);
      const snapshot = entries.get("Doc_0/Annots/Index_" + slot + ".dat");
      if (
        identity &&
        (!snapshot || medicalDigest(snapshot) !== medicalDigest(entries.get(medicalAnnotations) ?? new Uint8Array()))
      )
        error("annotation-index", "加注索引与签发时记录不符。", medicalAnnotations);
    }
  } catch (cause) {
    error("format", cause instanceof Error ? cause.message : String(cause));
  }
  return {
    digest: medicalDigest(bytes),
    ...(firstPageBytes ? { firstPageBytes } : {}),
    status: findings.some((f) => f.level === "error") ? "invalid" : findings.length ? "unverified" : "verified",
    ...(identity ? { identity } : {}),
    signatures,
    findings
  };
}
