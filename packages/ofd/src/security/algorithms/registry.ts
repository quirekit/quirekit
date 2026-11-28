import { md5, sha1 } from "@noble/hashes/legacy.js";
import { sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { ecdsaVerifier } from "./ecdsa";
import { oids } from "./oids";
import { rsaVerifier } from "./rsa";
import { verifySm2 } from "./sm2";
import { sm3 } from "./sm3";
import type {
  OFDCryptoAlgorithmOptions,
  OFDCryptoAlgorithms,
  OFDDigestImplementation,
  OFDSignatureVerifierImplementation
} from "./types";

// SM3 also answers to 401.1 and 401.2; producers in the sample corpus label plain SM3 with 401.2.
const builtinDigests: readonly OFDDigestImplementation[] = [
  { names: [oids.sm3, `${oids.sm3}.1`, `${oids.sm3}.2`, "SM3"], digest: sm3 },
  { names: [oids.sha256, "SHA-256", "SHA256"], digest: data => sha256(data) },
  { names: [oids.sha384, "SHA-384", "SHA384"], digest: data => sha384(data) },
  { names: [oids.sha512, "SHA-512", "SHA512"], digest: data => sha512(data) },
  { names: [oids.sha1, "SHA-1", "SHA1"], digest: data => sha1(data) },
  { names: [oids.md5, "MD5"], digest: data => md5(data) }
];

const builtinVerifiers: readonly OFDSignatureVerifierImplementation[] = [
  { names: [oids.sm2WithSm3, "SM2-SM3", "SM3withSM2"], verify: input => verifySm2(input) },
  {
    names: [oids.sha256WithRsa, "RSA-PKCS1-v1_5-SHA256", "SHA256withRSA"],
    verify: rsaVerifier("SHA-256")
  },
  {
    names: [oids.sha384WithRsa, "RSA-PKCS1-v1_5-SHA384", "SHA384withRSA"],
    verify: rsaVerifier("SHA-384")
  },
  {
    names: [oids.sha512WithRsa, "RSA-PKCS1-v1_5-SHA512", "SHA512withRSA"],
    verify: rsaVerifier("SHA-512")
  },
  { names: [oids.ecdsaWithSha256, "SHA256withECDSA"], verify: ecdsaVerifier(sha256) },
  { names: [oids.ecdsaWithSha384, "SHA384withECDSA"], verify: ecdsaVerifier(sha384) },
  { names: [oids.ecdsaWithSha512, "SHA512withECDSA"], verify: ecdsaVerifier(sha512) }
];

/**
 * @param name - Identifier from a file or registration.
 * @returns Lookup key.
 */
function key(name: string): string {
  return name.trim().toUpperCase();
}

/**
 * Assembles the digest and signature algorithms used by verification.
 * Registered implementations replace built-ins that answer to the same name.
 * @param options - Additional or replacement algorithms.
 * @returns Immutable lookup.
 */
export function createOFDCryptoAlgorithms(
  options: OFDCryptoAlgorithmOptions = {}
): OFDCryptoAlgorithms {
  const digests = new Map<string, OFDDigestImplementation>();
  const verifiers = new Map<string, OFDSignatureVerifierImplementation>();
  const builtins = options.builtins ?? true;

  for (const item of [...(builtins ? builtinDigests : []), ...(options.digests ?? [])]) {
    for (const name of item.names) {
      digests.set(key(name), item);
    }
  }
  for (const item of [...(builtins ? builtinVerifiers : []), ...(options.verifiers ?? [])]) {
    for (const name of item.names) {
      verifiers.set(key(name), item);
    }
  }
  return Object.freeze({
    digest: (name: string) => digests.get(key(name)),
    verifier: (name: string) => verifiers.get(key(name))
  });
}
