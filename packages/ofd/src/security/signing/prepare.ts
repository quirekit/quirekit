import { readSourceArchive, writeSourceArchive } from "../../preservation/archive";
import { oids, signatureDigests } from "../algorithms/oids";
import { createOFDCryptoAlgorithms } from "../algorithms/registry";
import { allocateSignature, annotationEntries, escapeXml } from "./package";
import type { OFDPreparedSignature, OFDSignatureDraftOptions } from "./types";

const encoder = new TextEncoder();

/**
 * @param bytes - Digest.
 * @returns Base64 text.
 */
function base64(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) {
    text += String.fromCharCode(byte);
  }
  return btoa(text);
}

/**
 * @param date - Instant.
 * @returns Local `YYYY-MM-DD HH:mm:ss`, the form common producers write.
 */
function localTime(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/**
 * Writes a new signature into a package except for its value (GB/T 33190 chapter 18, GM/T 0099 7.2.6): registers it in
 * the signature list, digests every protected file and writes the signature description with its appearances. Only new
 * files are added and only the unprotected list changes, so earlier signatures that allow later signing stay valid.
 * @param bytes - Package to sign, including any edits to be covered by the signature.
 * @param options - Signature type, algorithms, appearances and protection scope.
 * @returns The description to sign and everything needed to complete the package.
 */
export async function prepareOFDSignature(
  bytes: Uint8Array,
  options: OFDSignatureDraftOptions
): Promise<OFDPreparedSignature> {
  const entries = readSourceArchive(bytes, {});
  const algorithms = options.algorithms ?? createOFDCryptoAlgorithms();
  const checkMethod = options.checkMethod ?? oids.sm3;
  const fileDigest = algorithms.digest(checkMethod);
  const digestMethod = options.descriptionDigest ?? signatureDigests[options.signatureMethod];
  const descriptionDigest = digestMethod ? algorithms.digest(digestMethod) : undefined;

  if (!fileDigest) {
    throw new Error(`不支持摘要算法 ${checkMethod}。`);
  }
  if (!digestMethod || !descriptionDigest) {
    throw new Error(`无法确定签名算法 ${options.signatureMethod} 对签名描述使用的摘要算法。`);
  }

  // Phase 1: register the signature; OFD.xml changes only when the document gains its first signature list.
  const slot = allocateSignature(entries, options.documentPath, options.type, options.relative);

  for (const [path, value] of slot.updates) {
    entries.set(path, value);
  }

  const signaturePath = `${slot.directory}/Signature.xml`;
  const signedValuePath = `${slot.directory}/SignedValue.dat`;
  const sealPath = options.seal ? `${slot.directory}/Seal.esl` : undefined;

  if (options.seal && sealPath) {
    entries.set(sealPath, options.seal.slice());
  }
  if (options.appearance) {
    if (
      options.type !== "Sign" ||
      !["png", "jpg"].includes(options.appearance.format) ||
      !options.appearance.data.length
    ) {
      throw new Error("数字签名外观需要 Sign 类型和有效图片。");
    }
    entries.set(
      `${slot.directory}/Appearance.${options.appearance.format}`,
      options.appearance.data.slice()
    );
  }
  for (const stamp of options.stamps ?? []) {
    if (stamp.document !== slot.documentPath) {
      throw new Error(`章位属于 ${stamp.document}，与签署的文档 ${slot.documentPath} 不一致。`);
    }
  }

  // Phase 2: protect every file except this signature's own description and value, the list when later signing is
  // allowed, and annotations when they stay open. Earlier signatures' files are protected, chaining the signatures.
  const excluded = new Set([signaturePath, signedValuePath]);

  if (options.allowLaterSignatures ?? true) {
    excluded.add(slot.listPath);
  }
  if (options.protectAnnotations === false || options.protectAnnotations === "except-list") {
    for (const path of annotationEntries(entries, slot.documentPath, options.protectAnnotations === "except-list")) {
      excluded.add(path);
    }
  }

  const references = [...entries.keys()]
    .filter(path => !excluded.has(path) && !path.endsWith("/"))
    .sort((left, right) =>
      left === "OFD.xml" ? -1 : right === "OFD.xml" ? 1 : left < right ? -1 : left > right ? 1 : 0
    );
  const referenceXml: string[] = [];

  for (const path of references) {
    referenceXml.push(
      `<ofd:Reference FileRef="/${escapeXml(path)}"><ofd:CheckValue>${base64(await fileDigest.digest(entries.get(path)!))}</ofd:CheckValue></ofd:Reference>`
    );
  }

  // Phase 3: the description, in the element order of GB/T 33190 appendix A.8.
  const provider = options.provider ?? { name: "QuireKit" };
  const stamps = (options.stamps ?? []).map(
    (stamp, index) =>
      `<ofd:StampAnnot ID="${slot.id}-${index + 1}" PageRef="${escapeXml(stamp.pageRef)}" Boundary="${escapeXml(stamp.boundary)}"${stamp.clip ? ` Clip="${escapeXml(stamp.clip)}"` : ""}/>`
  );
  const description = encoder.encode(
    `<?xml version="1.0" encoding="UTF-8"?>\n<ofd:Signature xmlns:ofd="http://www.ofdspec.org/2016"><ofd:SignedInfo>` +
      `<ofd:Provider ProviderName="${escapeXml(provider.name)}"${provider.version ? ` Version="${escapeXml(provider.version)}"` : ""}${provider.company ? ` Company="${escapeXml(provider.company)}"` : ""}/>` +
      `<ofd:SignatureMethod>${escapeXml(options.signatureMethod)}</ofd:SignatureMethod><ofd:SignatureDateTime>${escapeXml(options.signedAt ?? localTime(new Date()))}</ofd:SignatureDateTime>` +
      `<ofd:References CheckMethod="${escapeXml(checkMethod)}">${referenceXml.join("")}</ofd:References>${stamps.join("")}` +
      `${sealPath ? `<ofd:Seal><ofd:BaseLoc>/${escapeXml(sealPath)}</ofd:BaseLoc></ofd:Seal>` : ""}</ofd:SignedInfo>` +
      `<ofd:SignedValue>/${escapeXml(signedValuePath)}</ofd:SignedValue></ofd:Signature>`
  );
  entries.set(signaturePath, description);
  return Object.freeze({
    id: slot.id,
    documentPath: slot.documentPath,
    signaturePath,
    signedValuePath,
    description,
    digest: await descriptionDigest.digest(description),
    digestMethod,
    references: Object.freeze(references),
    entries
  });
}

/**
 * Completes a prepared signature with the value returned by the signing service.
 * @param prepared - Result of `prepareOFDSignature`.
 * @param signedValue - Electronic seal or SignedData bytes.
 * @returns Signed package bytes.
 */
export function completeOFDSignature(
  prepared: OFDPreparedSignature,
  signedValue: Uint8Array
): Uint8Array {
  if (!signedValue.length) {
    throw new Error("签名服务没有返回签名值。");
  }

  const entries = new Map(prepared.entries);
  entries.set(prepared.signedValuePath, signedValue.slice());
  return writeSourceArchive(entries);
}
