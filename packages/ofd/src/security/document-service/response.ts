import { readSourceArchive } from "../../preservation/archive";
import { parseSourceBoundary } from "../../preservation/model/boundary";
import type { SourceBase } from "../../preservation/model/types";
import { readSignatureDescription } from "../verification/description";
import { sameBytes } from "../verification/digests";
import { asn1Time } from "../verification/rules";
import { verifyOFDSignatures } from "../verification/verify";
import { checkMembers, signatureList } from "./manifest";
import type { OFDDocumentSealOptions, OFDDocumentSealResult, OFDDocumentSealUpload } from "./types";

/**
 * @param original - Isolated unsigned revision.
 * @param input - Approved placement.
 * @param bytes - Exact response snapshot.
 * @param policy - Pinned certificate, algorithm and optional trust policy.
 * @returns Accepted package with the signed instant and verification evidence.
 */
export async function acceptDocumentSeal(
  original: SourceBase,
  input: OFDDocumentSealUpload,
  bytes: Uint8Array,
  policy: Omit<OFDDocumentSealOptions, "sign">
): Promise<OFDDocumentSealResult> {
  const entries = readSourceArchive(bytes, {});
  const list = signatureList(original, entries);
  const source = { readEntry: (path: string) => entries.get(path) };
  const report = await verifyOFDSignatures(
    source,
    policy.checkCertificate ? { checkCertificate: policy.checkCertificate } : {}
  );
  const signature = report.signatures[0];
  if (
    report.signatures.length !== 1 ||
    !signature?.id ||
    signature.status !== "valid" ||
    signature.type !== "Seal" ||
    !signature.signatureValueValid ||
    !signature.seal?.makerSignatureValid ||
    (policy.checkCertificate && signature.makerCertificateCheck?.trusted !== true) ||
    signature.signatureAlgorithm !== policy.algorithm
  ) {
    throw new Error("签回文件的电子签章未通过校验。");
  }
  // The seal maker and the actual signer are different roles. A matching
  // maker or matching serial number alone cannot identify the selected key.
  if (!signature.signer || !sameBytes(policy.certificate, signature.signer.der)) {
    throw new Error("签回文件的签署人证书与预期不符。");
  }
  if (policy.expectedSealId !== undefined && signature.seal.id !== policy.expectedSealId) {
    throw new Error("签回文件的电子印章标识与预期不符。");
  }
  const stamp = signature.stamps[0];
  if (
    signature.documentPath !== input.stamp.document ||
    signature.stamps.length !== 1 ||
    stamp?.pageRef !== input.stamp.pageRef
  ) {
    throw new Error("签回文件的签署文档、页码或章位数量与预期不符。");
  }
  const actual = parseSourceBoundary(stamp.boundary);
  // The editor stores hundredths of a millimetre. Allow for float ratios
  // round-tripped by the provider, never a change in page or seal size.
  for (const key of ["x", "y", "width", "height"] as const) {
    if (Math.abs(input.boundary[key] - actual[key]) > 0.01) {
      throw new Error("签回文件的章位或尺寸与预期不符。");
    }
  }
  const description = readSignatureDescription(source, signature.signaturePath);
  checkMembers(original, entries, list, signature, new Set(description.references.map(ref => ref.path)));
  const instant = asn1Time(signature.signedAt);
  if (instant === undefined || !/(?:Z|[+-]\d{4})$/u.test(signature.signedAt!)) {
    throw new Error("签回文件缺少可确定的签署时间。");
  }
  return { bytes, signatureId: signature.id, signedAt: new Date(instant), report };
}
