/** Algorithm identifiers that appear in OFD signatures; GM/T 0006 names the SM series. */
export const oids = {
  sm3: "1.2.156.10197.1.401",
  sm2WithSm3: "1.2.156.10197.1.501",
  sm2Sign: "1.2.156.10197.1.301.1",
  sm2Curve: "1.2.156.10197.1.301",
  ecPublicKey: "1.2.840.10045.2.1",
  p256: "1.2.840.10045.3.1.7",
  p384: "1.3.132.0.34",
  p521: "1.3.132.0.35",
  ecdsaWithSha256: "1.2.840.10045.4.3.2",
  ecdsaWithSha384: "1.2.840.10045.4.3.3",
  ecdsaWithSha512: "1.2.840.10045.4.3.4",
  rsaEncryption: "1.2.840.113549.1.1.1",
  sha256WithRsa: "1.2.840.113549.1.1.11",
  sha384WithRsa: "1.2.840.113549.1.1.12",
  sha512WithRsa: "1.2.840.113549.1.1.13",
  sha256: "2.16.840.1.101.3.4.2.1",
  sha384: "2.16.840.1.101.3.4.2.2",
  sha512: "2.16.840.1.101.3.4.2.3",
  sha1: "1.3.14.3.2.26",
  md5: "1.2.840.113549.2.5",
  signedData: "1.2.840.113549.1.7.2",
  sm2SignedData: "1.2.156.10197.6.1.4.2.2",
  messageDigest: "1.2.840.113549.1.9.4",
  timeStampToken: "1.2.840.113549.1.9.16.2.14"
} as const;

/** Digest each built-in signature algorithm applies to the signature description before signing. */
export const signatureDigests: Readonly<Record<string, string>> = {
  [oids.sm2WithSm3]: oids.sm3,
  [oids.sha256WithRsa]: oids.sha256,
  [oids.sha384WithRsa]: oids.sha384,
  [oids.sha512WithRsa]: oids.sha512
};

/**
 * Combines a CMS signer's separate digest and signature identifiers into one signature algorithm name.
 * @param digest - Digest algorithm OID.
 * @param signature - Signature algorithm OID.
 * @returns Combined identifier understood by the registry.
 */
export function combineSignatureAlgorithm(digest: string, signature: string): string {
  if (signature === oids.sm2Sign && digest === oids.sm3) {
    return oids.sm2WithSm3;
  }
  if (signature === oids.rsaEncryption) {
    const combined = {
      [oids.sha256]: oids.sha256WithRsa,
      [oids.sha384]: oids.sha384WithRsa,
      [oids.sha512]: oids.sha512WithRsa
    }[digest];
    if (combined) {
      return combined;
    }
  }
  return signature;
}
