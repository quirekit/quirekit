import { oids, signatureDigests } from "../algorithms/oids";
import { createOFDCryptoAlgorithms } from "../algorithms/registry";
import { issuerAndSerial } from "../der/certificate-id";
import {
  derGeneralizedTime,
  derInteger,
  derOctets,
  derOid,
  derSequence,
  derSet,
  derValue,
  generalizedTime
} from "../der/writer";
import type { OFDTestSigner } from "./signer";

/** TSTInfo content type (RFC 3161). */
const tstInfo = "1.2.840.113549.1.9.16.1.4";
/** Policy under the ITU-T “example” arc, marking tokens that no authority issued. */
const testPolicy = "2.999.1";

/**
 * Creates a timestamp service for tests and demonstrations: tokens follow RFC 3161 (a SignedData over TSTInfo) and are
 * signed by the given test signer, so no authority vouches for the time.
 * @param signer - Test signer acting as the timestamp authority.
 * @returns Function returning a token over the given signature value.
 */
export function createOFDTestTimestamper(
  signer: OFDTestSigner
): (signature: Uint8Array) => Promise<Uint8Array> {
  let serial = 0;
  const algorithms = createOFDCryptoAlgorithms();
  const sm2 = signer.algorithm === oids.sm2WithSm3;
  const digestMethod = signatureDigests[signer.algorithm]!;
  const digest = algorithms.digest(digestMethod)!;
  const digestAlgorithm = derSequence(derOid(digestMethod), ...(sm2 ? [] : [Uint8Array.of(5, 0)]));
  return async signature => {
    const info = derSequence(
      derInteger(1),
      derOid(testPolicy),
      derSequence(digestAlgorithm, derOctets(await digest.digest(signature))),
      derInteger(Date.now() * 1000 + (++serial % 1000)),
      derGeneralizedTime(generalizedTime(new Date()))
    );
    const attributes = [
      derSequence(derOid("1.2.840.113549.1.9.3"), derSet(derOid(tstInfo))),
      derSequence(derOid(oids.messageDigest), derSet(derOctets(await digest.digest(info))))
    ];
    const signerInfo = derSequence(
      derInteger(1),
      issuerAndSerial(signer.certificate),
      digestAlgorithm,
      derValue(160, ...attributes),
      derSequence(
        derOid(sm2 ? oids.sm2Sign : oids.rsaEncryption),
        ...(sm2 ? [] : [Uint8Array.of(5, 0)])
      ),
      derOctets(await signer.sign(derSet(...attributes)))
    );
    const signedData = derSequence(
      derInteger(3),
      derSet(digestAlgorithm),
      derSequence(derOid(tstInfo), derValue(160, derOctets(info))),
      derValue(160, signer.certificate),
      derSet(signerInfo)
    );
    return derSequence(derOid(oids.signedData), derValue(160, signedData));
  };
}
