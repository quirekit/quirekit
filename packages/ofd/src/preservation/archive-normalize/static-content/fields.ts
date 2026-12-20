import type { OFDSignatureVerification } from "../../../security/verification/types";

/**
 * Uses the digest bound by the original signed value. Neither the ZIP digest nor a digest of the derived copy
 * can stand in for the signing-time value.
 * @param signature - One original verification result.
 * @returns Historical properties for a retained annotation.
 */
export function signatureFields(signature: OFDSignatureVerification): Readonly<Record<string, string>> {
  const seal = signature.type === "Seal";
  return {
    原签名标识: signature.id,
    [seal ? "签章人名称" : "签名人"]: signature.signer!.subject,
    证书编号: signature.signer!.serialNumber,
    [seal ? "签章时间" : "签名时间"]: signature.signedAt!,
    摘要算法: signature.signedDigest!.algorithm,
    签署时文档摘要值: signature.signedDigest!.hex,
    ...(seal && signature.seal?.name ? { 印章名称: signature.seal.name } : {})
  };
}
