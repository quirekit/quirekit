import type { OFDCryptoAlgorithms } from "../algorithms/types";
import type { SignedValueSignature } from "./signed-value";
import type { OFDPublicKey } from "./types";

/**
 * Checks one signature value with the registered verifier for its algorithm.
 * @param signed - Message, signature and algorithm.
 * @param publicKey - Signer key.
 * @param algorithms - Registry.
 * @returns Whether it verifies; an unsupported algorithm throws.
 */
export async function checkOFDSignatureValue(
  signed: SignedValueSignature,
  publicKey: OFDPublicKey,
  algorithms: OFDCryptoAlgorithms
): Promise<boolean> {
  const verifier = algorithms.verifier(signed.algorithm);
  if (!verifier) {
    throw new Error(`不支持签名算法 ${signed.algorithm}。`);
  }
  return verifier.verify({ data: signed.message, signature: signed.signature, publicKey });
}
