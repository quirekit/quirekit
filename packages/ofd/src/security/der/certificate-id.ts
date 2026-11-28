import { derSequence } from "./writer";
import { DerReader } from "./reader";

/**
 * Extracts the issuer and serial number of a certificate as the DER `IssuerAndSerialNumber` that identifies a CMS signer.
 * @param certificate - DER certificate.
 * @returns Encoded `SEQUENCE { issuer, serialNumber }`.
 */
export function issuerAndSerial(certificate: Uint8Array): Uint8Array {
  const reader = new DerReader(certificate);
  const [tbs] = reader.children(reader.root(), 48);
  const fields = reader.children(tbs, 48);
  const offset = fields[0]?.tag === 160 ? 1 : 0;
  return derSequence(
    reader.encoded(fields[offset + 2]!),
    reader.encoded(reader.expect(fields[offset], 2))
  );
}
