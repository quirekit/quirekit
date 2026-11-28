import { oids } from "../algorithms/oids";
import { createOFDSm2KeyPair, signOFDSm2 } from "../algorithms/sm2-sign";
import {
  derBits,
  derInteger,
  derOid,
  derSequence,
  derSet,
  derUtcTime,
  derUtf8,
  derValue
} from "../der/writer";
import type { OFDMessageSigner } from "../signing/assemble/types";

/** Software signer with a self-signed certificate, for tests and demonstrations only. */
export interface OFDTestSigner {
  /** Signature algorithm OID. */
  readonly algorithm: string;
  /** Self-signed DER certificate; its subject says it is a test certificate. */
  readonly certificate: Uint8Array;
  /** Signs a message with the in-memory private key. */
  readonly sign: OFDMessageSigner;
}

/** Options for a test signer. */
export interface OFDTestSignerOptions {
  /** Common name; “（测试证书）” is appended. */
  readonly name: string;
  /** Key type; defaults to SM2. */
  readonly algorithm?: "SM2" | "RSA";
  /** Validity in years from `validFrom`; defaults to 1. */
  readonly years?: number;
  /** Start of validity; defaults to now. */
  readonly validFrom?: Date;
  /** Declare the critical timestamping purpose a timestamp authority's certificate carries (GB/T 20520 7.1.1 i). */
  readonly timestamping?: boolean;
}

/**
 * @param date - Instant.
 * @returns UTCTime text.
 */
function utc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:T]/gu, "")
    .replace(/\.\d+Z$/u, "Z")
    .slice(2);
}

/**
 * Creates a signer whose key lives only in memory and whose certificate signs itself. Signatures verify, but nothing
 * vouches for the signer: the certificate is marked as a test certificate and has no legal effect.
 * @param options - Name, algorithm and validity.
 * @returns Test signer.
 */
export async function createOFDTestSigner(options: OFDTestSignerOptions): Promise<OFDTestSigner> {
  const now = options.validFrom ?? new Date();
  const until = new Date(now);
  until.setUTCFullYear(until.getUTCFullYear() + (options.years ?? 1));
  const name = derSequence(
    derSet(derSequence(derOid("2.5.4.3"), derUtf8(`${options.name}（测试证书）`))),
    derSet(derSequence(derOid("2.5.4.10"), derUtf8("QuireKit 测试")))
  );
  const validity = derSequence(derUtcTime(utc(now)), derUtcTime(utc(until)));
  const serial = derInteger(
    BigInt(now.getTime()) * 1000n + BigInt(Math.floor(Math.random() * 1000))
  );
  let algorithm: string;
  let spki: Uint8Array;
  let sign: OFDMessageSigner;

  if ((options.algorithm ?? "SM2") === "SM2") {
    const keys = createOFDSm2KeyPair();
    algorithm = oids.sm2WithSm3;
    spki = derSequence(
      derSequence(derOid(oids.ecPublicKey), derOid(oids.sm2Curve)),
      derBits(keys.publicKey)
    );
    sign = async message => signOFDSm2(message, keys.privateKey);
  } else {
    const parameters = {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: Uint8Array.of(1, 0, 1),
      hash: "SHA-256"
    };
    const pair = await crypto.subtle.generateKey(parameters, false, ["sign", "verify"]);
    algorithm = oids.sha256WithRsa;
    spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
    sign = async message =>
      new Uint8Array(await crypto.subtle.sign(parameters, pair.privateKey, message.slice()));
  }

  const signatureAlgorithm = derSequence(
    derOid(algorithm),
    ...(algorithm === oids.sha256WithRsa ? [Uint8Array.of(5, 0)] : [])
  );
  // A critical key usage of digital signature and non-repudiation, as signing certificates declare (RFC 5280 4.2.1.3).
  const keyUsage = derSequence(
    derOid("2.5.29.15"),
    derValue(1, Uint8Array.of(255)),
    derValue(4, derValue(3, Uint8Array.of(6, 0xc0)))
  );
  const timestamping = derSequence(
    derOid("2.5.29.37"),
    derValue(1, Uint8Array.of(255)),
    derValue(4, derSequence(derOid("1.3.6.1.5.5.7.3.8")))
  );
  const tbs = derSequence(
    derValue(160, derInteger(2)),
    serial,
    signatureAlgorithm,
    name,
    validity,
    name,
    spki,
    derValue(163, derSequence(keyUsage, ...(options.timestamping ? [timestamping] : [])))
  );
  const certificate = derSequence(tbs, signatureAlgorithm, derBits(await sign(tbs)));
  return Object.freeze({ algorithm, certificate, sign });
}
