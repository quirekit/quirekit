import type { OFDCryptoAlgorithms } from "../algorithms/types";
import { sameBytes } from "./digests";
import type { SignedValueEvidence } from "./signed-value";
import type { OFDCertificateInfo, OFDTimestampCheck } from "./types";

/** Facts the local validity rules need, all read from the signed value. */
interface SignatureRuleFacts {
  /** `Seal` for an electronic seal signature, `Sign` for a digital signature. */
  readonly type: "Seal" | "Sign";
  /** Signer certificate as carried. */
  readonly signerCertificate: Uint8Array;
  /** Parsed signer certificate. */
  readonly signer: OFDCertificateInfo;
  /** Signing time as written (`timeInfo` or the `signingTime` attribute). */
  readonly signedAt?: string;
  /** `SignatureDateTime` of the signature description, used when the signed value carries no time. */
  readonly declaredAt?: string;
  /** Electronic seal facts. */
  readonly seal?: SignedValueEvidence["seal"];
  /** Parsed maker certificate. */
  readonly maker?: OFDCertificateInfo;
  /** Whether the maker's signature over the seal holds. */
  readonly makerSignatureValid?: boolean;
  /** Timestamp check, when the value carries a token. */
  readonly timestamp?: OFDTimestampCheck;
}

/** Key usages that allow a certificate to sign: digital signature or non-repudiation (GB/T 20518 5.2.4.2.4). */
const signingUsages = ["digitalSignature", "nonRepudiation"];

/**
 * Applies the validity rules GB/T 38540 7.3 and GM/T 0047 4.4–4.6 list beyond the signature value and the original
 * digest, in their order: signer listed in the seal (c), seal validity (d), signer key usage (e), signing time within
 * the signer certificate (f) and the timestamp (h). Trust chains and revocation stay with the host's certificate check.
 * @param facts - Signed value facts.
 * @param algorithms - Digests for certificate-digest lists.
 * @returns Chinese reason of the first failed rule, or undefined when every rule that applies holds.
 */
export async function checkOFDSignatureRules(
  facts: SignatureRuleFacts,
  algorithms: OFDCryptoAlgorithms
): Promise<string | undefined> {
  const act = facts.type === "Seal" ? "签章" : "签名";
  const signedAt = asn1Time(facts.signedAt);
  const seal = facts.seal;
  // c) The signer certificate must be one the seal lists, by bytes or by digest.
  if (seal?.signers && !(await listed(seal.signers, facts.signerCertificate, algorithms))) {
    return "签章者证书不在电子印章的签章者证书列表中。";
  }
  // d) The seal itself: maker signature, maker key usage, creation within the maker certificate, signing within the seal's validity.
  if (seal) {
    if (facts.makerSignatureValid === false) {
      return "电子印章的制章者签名无效。";
    }
    if (facts.maker && !signs(facts.maker)) {
      return "制章者证书的密钥用法不允许签名。";
    }
    if (facts.maker && !within(asn1Time(seal.createdAt), facts.maker)) {
      return "制章时间不在制章者证书有效期内。";
    }

    const from = asn1Time(seal.validFrom);
    const to = asn1Time(seal.validTo);

    if (
      signedAt !== undefined &&
      from !== undefined &&
      to !== undefined &&
      (signedAt < from || signedAt > to)
    ) {
      return "签章时间不在电子印章有效期内。";
    }
  }
  // e) and f) The signer certificate must allow signing and be valid at the signing time.
  if (!signs(facts.signer)) {
    return `${act}者证书的密钥用法不允许签名。`;
  }
  if (!within(signedAt, facts.signer)) {
    return `${act}时间不在${act}者证书有效期内。`;
  }
  // A time not in ASN.1 form, or none in the signed value, falls back to a local reading; a zoneless one may be any zone.
  const declared =
    signedAt === undefined
      ? (declaredTime(facts.signedAt) ?? declaredTime(facts.declaredAt))
      : undefined;

  if (declared && !within(declared.at, facts.signer, declared.slack)) {
    return `${act}时间不在${act}者证书有效期内。`;
  }
  // h) A timestamp must hold, must not precede the signing time and must fall within the signer certificate.
  if (facts.timestamp) {
    if (!facts.timestamp.valid) {
      return `时间戳无效：${facts.timestamp.reason ?? "原因未知。"}`;
    }

    const stamped = asn1Time(facts.timestamp.time);

    if (signedAt !== undefined && stamped !== undefined && signedAt > stamped) {
      return `${act}时间晚于时间戳时间。`;
    }
    if (!within(stamped, facts.signer)) {
      return `时间戳时间不在${act}者证书有效期内。`;
    }
  }
  return undefined;
}

/**
 * @param certificate - Certificate.
 * @returns Whether its declared key usage, if any, allows signing.
 */
function signs(certificate: OFDCertificateInfo): boolean {
  return !certificate.keyUsage || certificate.keyUsage.some(usage => signingUsages.includes(usage));
}

/**
 * @param time - Instant, when known.
 * @param certificate - Certificate.
 * @returns Whether the instant lies within its validity; unknown instants pass.
 */
function within(time: number | undefined, certificate: OFDCertificateInfo, slack = 0): boolean {
  const from = asn1Time(certificate.notBefore);
  const to = asn1Time(certificate.notAfter);
  return (
    time === undefined ||
    from === undefined ||
    to === undefined ||
    (time >= from - slack && time <= to + slack)
  );
}

/** Widest offset of a local time zone from UTC, in milliseconds. */
const zoneSlack = 14 * 3_600_000;

/**
 * Reads `SignatureDateTime`, written either as an ASN.1-style time or as `YYYY-MM-DD HH:mm:ss` local time.
 * @param text - Declared time.
 * @returns The instant read as UTC and the tolerance its unknown zone needs, or undefined.
 */
function declaredTime(
  text: string | undefined
): { readonly at: number; readonly slack: number } | undefined {
  const compact = text
    ?.trim()
    .replace(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/u, "$1$2$3$4$5$6");
  const at = asn1Time(compact);
  return at === undefined
    ? undefined
    : { at, slack: /(?:Z|[+-]\d{4})$/u.test(compact!) ? 0 : zoneSlack };
}

/**
 * @param list - Seal signer list.
 * @param certificate - Signer certificate.
 * @param algorithms - Digests.
 * @returns Whether the certificate is listed; a list whose digests use only unknown algorithms throws.
 */
async function listed(
  list: NonNullable<NonNullable<SignedValueEvidence["seal"]>["signers"]>,
  certificate: Uint8Array,
  algorithms: OFDCryptoAlgorithms
): Promise<boolean> {
  if ("certificates" in list) {
    return list.certificates.some(item => sameBytes(item, certificate));
  }

  let known = false;

  for (const entry of list.digests) {
    const digest = algorithms.digest(entry.algorithm);
    if (!digest) {
      continue;
    }

    known = true;

    if (sameBytes(await digest.digest(certificate), entry.value)) {
      return true;
    }
  }
  if (!known && list.digests.length) {
    throw new Error("电子印章的签章者证书列表使用了不支持的杂凑算法。");
  }
  return false;
}

/**
 * Reads ASN.1 UTCTime (`YYMMDDHHMMSSZ`) and GeneralizedTime (`YYYYMMDDHHMMSS[.f][Z|±hhmm]`); a GeneralizedTime
 * without zone is read as UTC, as GB/T 20518 requires UTC.
 * @param text - Time as written.
 * @returns Milliseconds since the epoch, or undefined when absent or unreadable.
 */
export function asn1Time(text: string | undefined): number | undefined {
  const match =
    text &&
    /^(\d{2}|\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.\d+)?(Z|[+-]\d{4})?$/u.exec(
      text.trim()
    );
  if (!match) {
    return undefined;
  }

  const year =
    match[1]!.length === 2
      ? (Number(match[1]) >= 50 ? 1900 : 2000) + Number(match[1])
      : Number(match[1]);
  const utc = Date.UTC(
    year,
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? 0)
  );
  const zone =
    match[7] && match[7] !== "Z"
      ? (match[7].startsWith("-") ? -1 : 1) *
        (Number(match[7].slice(1, 3)) * 60 + Number(match[7].slice(3)))
      : 0;
  return utc - zone * 60_000;
}
