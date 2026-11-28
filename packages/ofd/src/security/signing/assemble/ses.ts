import { signatureDigests } from "../../algorithms/oids";
import { createOFDCryptoAlgorithms } from "../../algorithms/registry";
import { DerReader } from "../../der/reader";
import {
  derBits,
  derGeneralizedTime,
  derIa5,
  derInteger,
  derOctets,
  derOid,
  derSequence,
  derValue,
  generalizedTime
} from "../../der/writer";
import type { OFDSealSignatureAssembly } from "./types";

/**
 * Assembles a GB/T 38540 electronic seal signature (`SES_Signature`) around the issued seal: the to-be-signed
 * structure binds the seal, signing time and the description digest, and the signer signs its DER encoding.
 * @param input - Description, seal, signer certificate and signing function.
 * @returns Signed value bytes.
 */
export async function assembleOFDSealSignature(
  input: OFDSealSignatureAssembly
): Promise<Uint8Array> {
  const reader = new DerReader(input.seal);
  const seal = reader.children(reader.root(), 48);
  const header = reader.children(reader.children(seal[0], 48)[0], 48);
  const version = Number(reader.integer(header[1]));

  if (version !== 4 && version !== 5) {
    throw new Error(`印章是第 ${version} 版结构，只能按 GB/T 38540（第 4、5 版）签署。`);
  }

  const digestMethod = signatureDigests[input.algorithm];
  const digest =
    digestMethod && (input.algorithms ?? createOFDCryptoAlgorithms()).digest(digestMethod);

  if (!digest) {
    throw new Error(`签名算法 ${input.algorithm} 没有对应的摘要算法。`);
  }

  const tbs = derSequence(
    derInteger(version),
    input.seal,
    derGeneralizedTime(generalizedTime(input.signedAt ?? new Date())),
    derBits(await digest.digest(input.description)),
    derIa5(input.propertyInfo)
  );
  const signature = await input.sign(tbs);
  const token = await input.timestamp?.(signature);
  return derSequence(
    tbs,
    derOctets(input.certificate),
    derOid(input.algorithm),
    derBits(signature),
    ...(token ? [derValue(160, derBits(token))] : [])
  );
}
