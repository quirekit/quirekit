import type { OFDSignatureVerification } from "../../../security/verification/types";

/**
 * Uses the digest bound by the original signed value. Neither the ZIP digest nor a digest of the derived copy
 * can stand in for the signing-time value.
 * @param signature - One original verification result.
 * @param merged - Keep the original list owner when IDs can repeat across documents.
 * @returns Historical properties, or no attribution if the description cannot be bound to the signer.
 */
export function signatureFields(signature: OFDSignatureVerification, merged = false): Readonly<Record<string, string>> | undefined {
  const { signer, signedAt, signedDigest } = signature;
  if (!signature.signatureValueValid || signature.changes.some(change => change.path === signature.signaturePath)
    || !signer?.subject || !signer.serialNumber || !signedAt || !signedDigest?.hex || !signedDigest.algorithm) return;
  const seal = signature.type === "Seal";
  return {
    ...(merged && { 原文档: signature.documentPath }),
    原签名标识: signature.id,
    原件验签结果: signature.status,
    原件证书信任: signature.certificate,
    [seal ? "签章人名称" : "签名人"]: signer.subject,
    证书编号: signer.serialNumber,
    [seal ? "签章时间" : "签名时间"]: signedAt,
    摘要算法: signedDigest.algorithm,
    签署时文档摘要值: signedDigest.hex,
    ...(seal && signature.seal?.name ? { 印章名称: signature.seal.name } : {})
  };
}
