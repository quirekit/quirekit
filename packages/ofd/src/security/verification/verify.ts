import { createOFDCryptoAlgorithms } from "../algorithms/registry";
import type { OFDCryptoAlgorithms } from "../algorithms/types";
import { readCertificate } from "../der/x509";
import { readSourceArchive } from "../../preservation/archive";
import {
  readSignatureDeclarations,
  readSignatureDescription,
  type SignatureDeclaration
} from "./description";
import { checkOFDCertificatePath } from "./chain";
import { checkOFDSignatureValue } from "./check-signature";
import { compareReferences, sameBytes } from "./digests";
import { checkOFDSignatureRules } from "./rules";
import { checkOFDTimestamp } from "./timestamp";
import {
  readSignedValue,
  type SignedValueEvidence
} from "./signed-value";
import type {
  OFDCertificateInfo,
  OFDSignatureChange,
  OFDSignatureEntrySource,
  OFDSignatureVerification,
  OFDSignatureVerificationReport,
  OFDSignatureVerifyOptions,
  OFDTimestampCheck
} from "./types";

/**
 * Verifies every signature of an OFD package (GB/T 33190 chapter 18, GM/T 0099 7.2.7): recomputes the protected
 * file digests, checks the signed value against the signature description, and asks the host about the certificate.
 * @param input - Package bytes, or a package reader such as an `OFDSourceDocument` (which includes unsaved edits).
 * @param options - Algorithms and host certificate policy.
 * @returns One result per signature, in list order.
 */
export async function verifyOFDSignatures(
  input: Uint8Array | OFDSignatureEntrySource,
  options: OFDSignatureVerifyOptions = {}
): Promise<OFDSignatureVerificationReport> {
  const source: OFDSignatureEntrySource =
    input instanceof Uint8Array ? archiveSource(input) : input;
  const algorithms = options.algorithms ?? createOFDCryptoAlgorithms();
  const signatures: OFDSignatureVerification[] = [];

  for (const declaration of readSignatureDeclarations(source)) {
    signatures.push(await verifyOne(source, declaration, algorithms, options));
  }
  return Object.freeze({
    signatures: Object.freeze(
      signatures.map((signature, index) => dependent(signature, signatures, new Set([index])))
    )
  });
}

/**
 * Applies GM/T 0099 B.2: a signature based on another is valid only when its base is, following the chain.
 * @param signature - Result.
 * @param all - Every result.
 * @param seen - Visited indexes, against cycles.
 * @returns The result, downgraded to unverifiable when a base is not valid.
 */
function dependent(
  signature: OFDSignatureVerification,
  all: readonly OFDSignatureVerification[],
  seen: Set<number>
): OFDSignatureVerification {
  if (!signature.relative || signature.status !== "valid") {
    return signature;
  }

  const index = all.findIndex(
    item => item.id === signature.relative && item.documentPath === signature.documentPath
  );
  const base =
    index >= 0 && !seen.has(index)
      ? dependent(all[index]!, all, new Set([...seen, index]))
      : undefined;

  if (base?.status === "valid") {
    return signature;
  }
  return Object.freeze({
    ...signature,
    status: "unverifiable",
    reason: base
      ? `所依附的签名 ${signature.relative} 未通过验证。`
      : `找不到所依附的签名 ${signature.relative}，或依附关系成环。`
  });
}

/**
 * @param bytes - Package.
 * @returns Reader over its entries.
 */
function archiveSource(bytes: Uint8Array): OFDSignatureEntrySource {
  const entries = readSourceArchive(bytes, {});
  return { readEntry: path => entries.get(path) };
}

/**
 * Checks one signature in the order of GM/T 0099 7.2.7: signed value against the description, then the protected
 * files; then the validity rules of GB/T 38540 7.3; certificate trust is consulted last and only for an intact signature.
 * @returns Result; failures to read or check become `unverifiable` with a reason.
 */
async function verifyOne(
  source: OFDSignatureEntrySource,
  declaration: SignatureDeclaration,
  algorithms: OFDCryptoAlgorithms,
  options: OFDSignatureVerifyOptions
): Promise<OFDSignatureVerification> {
  const base = {
    id: declaration.id,
    type: declaration.type,
    documentPath: declaration.documentPath,
    signaturePath: declaration.signaturePath,
    ...(declaration.relative ? { relative: declaration.relative } : {}),
    changes: [],
    format: "unknown" as const,
    timestamp: false,
    certificate: "unchecked" as const,
    stamps: []
  };
  if (declaration.error) {
    return Object.freeze({ ...base, status: "unverifiable", reason: declaration.error });
  }

  let description;

  try {
    description = readSignatureDescription(source, declaration.signaturePath);
  } catch (error) {
    return Object.freeze({
      ...base,
      status: "unverifiable",
      reason: message(error, "签名描述文件无法读取。")
    });
  }

  const result = {
    ...base,
    signedValuePath: description.signedValuePath,
    ...(description.references.some(reference => reference.path === declaration.listPath)
      ? { protectsSignatureList: true }
      : {}),
    checkMethod: description.checkMethod,
    stamps: description.stamps,
    ...(description.signedAt ? { signedAt: description.signedAt } : {})
  };
  const problems: string[] = [];

  const changes: OFDSignatureChange[] = [];

  // Phase 1 (7.2.7 a, b): digest the signature description, check that the signed value binds it and that its
  // signature verifies.
  let evidence;
  let signer;
  let maker;
  let signatureValueValid: boolean | undefined;
  let makerSignatureValid: boolean | undefined;
  let timestampCheck;
  let sealTimestampCheck: OFDTimestampCheck | undefined;
  let certificatePath;
  const value = source.readEntry(description.signedValuePath);

  try {
    if (!value) {
      throw new Error(`缺少签名值文件 ${description.signedValuePath}。`);
    }

    evidence = readSignedValue(value);
    signer = readCertificate(evidence.signer.certificate);
    let bound = true;

    if (evidence.boundDigest) {
      const hash = algorithms.digest(evidence.boundDigest.algorithm);
      if (!hash) {
        throw new Error(`不支持摘要算法 ${evidence.boundDigest.algorithm}。`);
      }
      bound = sameBytes(
        await hash.digest(evidence.boundContent ?? description.bytes),
        evidence.boundDigest.value
      );
    }
    if (evidence.boundContent) {
      bound &&= sameBytes(evidence.boundContent, description.bytes);
    }
    if (!bound) {
      changes.push({ path: declaration.signaturePath, kind: "changed" });
    }

    const signed = evidence.signsDescription
      ? { ...evidence.signer, message: description.bytes }
      : evidence.signer;
    signatureValueValid = await checkOFDSignatureValue(signed, signer.publicKey, algorithms);
    // Local evidence beyond the signature itself: the timestamp over the signature value and the issuer signatures.
    if (evidence.timestamp) {
      timestampCheck = await checkOFDTimestamp(
        evidence.timestamp,
        evidence.signer.signature,
        algorithms
      );
    }

    certificatePath = await checkOFDCertificatePath(
      signer,
      [...evidence.chain, ...(options.issuers ?? [])],
      algorithms
    );

    if (evidence.seal?.maker) {
      try {
        maker = readCertificate(evidence.seal.maker.certificate);
        makerSignatureValid = await checkOFDSignatureValue(
          evidence.seal.maker,
          maker.publicKey,
          algorithms
        );
      } catch {
        makerSignatureValid = undefined;
      }
      // The version 5 seal timestamp stamps the maker's signature value, as the signature's own token does its value.
      if (evidence.seal.timestamp) {
        sealTimestampCheck = await checkOFDTimestamp(
          evidence.seal.timestamp,
          evidence.seal.maker.signature,
          algorithms
        );
      }
    }
  } catch (error) {
    problems.push(message(error, "签名值无法解析。"));
  }

  // Phase 2 (7.2.7 c): digest every protected file and compare it with the recorded value. It runs even when the
  // signed value could not be checked, so files changed after signing are always listed.
  const digest = algorithms.digest(description.checkMethod);

  if (digest) {
    changes.push(...(await compareReferences(source, description, digest)));
  } else {
    problems.push(`不支持摘要算法 ${description.checkMethod}。`);
  }

  const facts = {
    ...result,
    changes: Object.freeze(changes),
    ...(signatureValueValid === undefined ? {} : { signatureValueValid }),
    format: evidence?.format ?? "unknown",
    ...(evidence?.sm2SignedData ? { sm2SignedData: true } : {}),
    ...(evidence
      ? { signatureAlgorithm: evidence.signer.algorithm, timestamp: !!evidence.timestamp }
      : {}),
    ...(evidence?.boundDigest ? { signedDigest: Object.freeze({
      algorithm: evidence.boundDigest.algorithm,
      hex: Array.from(evidence.boundDigest.value, byte => byte.toString(16).padStart(2, "0")).join("")
    }) } : {}),
    ...(evidence?.signedAt ? { signedAt: evidence.signedAt } : {}),
    ...(signer ? { signer } : {}),
    ...(evidence?.seal ? { seal: sealFacts(evidence.seal, maker, makerSignatureValid, sealTimestampCheck) } : {}),
    ...(timestampCheck ? { timestampCheck } : {}),
    ...(certificatePath ? { certificatePath } : {})
  };

  // A recorded digest that no longer matches is conclusive even when other checks could not run.
  if (changes.length || signatureValueValid === false) {
    const reason = changes.length
      ? `签名后有 ${changes.length} 个受保护文件被修改或删除。`
      : "签名值与签名描述不符，签名描述或签名值在签署后被改动。";
    return Object.freeze({ ...facts, status: "modified", reason: [reason, ...problems].join("") });
  }
  if (problems.length || !signer) {
    return Object.freeze({
      ...facts,
      status: "unverifiable",
      reason: problems.join("") || "签名值无法解析。"
    });
  }
  // GB/T 38540 7.3 c)–f), h): definite failures of the seal, the certificates' usage and validity times, and the timestamp.
  try {
    const failure = await checkOFDSignatureRules(
      {
        type: declaration.type,
        signerCertificate: evidence!.signer.certificate,
        signer,
        seal: evidence!.seal,
        ...(evidence!.signedAt ? { signedAt: evidence!.signedAt } : {}),
        ...(description.signedAt ? { declaredAt: description.signedAt } : {}),
        ...(maker ? { maker } : {}),
        ...(makerSignatureValid === undefined ? {} : { makerSignatureValid }),
        ...(timestampCheck ? { timestamp: timestampCheck } : {})
      },
      algorithms
    );
    if (failure) {
      return Object.freeze({ ...facts, status: "invalid", reason: failure });
    }
  } catch (error) {
    return Object.freeze({
      ...facts,
      status: "unverifiable",
      reason: message(error, "签名规则无法核对。")
    });
  }

  // Phase 3: trust belongs to the host. The maker certificate's result is a notice (GB/T 38540 7.3 d 2).
  if (!options.checkCertificate) {
    return Object.freeze({ ...facts, status: "valid" });
  }

  let notice = {};

  if (maker) {
    try {
      const makerDecision = await options.checkCertificate({
        certificate: maker,
        chain: [],
        signatureId: declaration.id,
        role: "maker",
        ...(evidence!.seal?.createdAt ? { signedAt: evidence!.seal.createdAt } : {})
      });
      notice = { makerCertificateCheck: Object.freeze({ ...makerDecision }) };
    } catch {
      /* A failed maker check leaves no notice; the signer decision below still applies. */
    }
  }
  try {
    const decision = await options.checkCertificate({
      certificate: signer,
      chain: evidence!.chain,
      signatureId: declaration.id,
      ...(facts.signedAt ? { signedAt: facts.signedAt } : {}),
      ...(evidence!.timestamp ? { timestamp: evidence!.timestamp } : {})
    });
    const certificateCheck = Object.freeze({ ...decision });
    return decision.trusted
      ? Object.freeze({
          ...facts,
          ...notice,
          status: "valid",
          certificate: "trusted",
          certificateCheck
        })
      : Object.freeze({
          ...facts,
          ...notice,
          status: "unverifiable",
          certificate: "untrusted",
          certificateCheck,
          reason: decision.reason || "签名者证书不受信任。"
        });
  } catch (error) {
    return Object.freeze({
      ...facts,
      status: "unverifiable",
      reason: message(error, "证书检查失败。")
    });
  }
}

/**
 * @param seal - Decoded seal.
 * @param maker - Maker certificate.
 * @param makerSignatureValid - Maker check.
 * @param timestampCheck - Check of the seal's own timestamp, when it carries one.
 * @returns Reported seal facts.
 */
function sealFacts(
  seal: NonNullable<SignedValueEvidence["seal"]>,
  maker: OFDCertificateInfo | undefined,
  makerSignatureValid: boolean | undefined,
  timestampCheck: OFDTimestampCheck | undefined
): NonNullable<OFDSignatureVerification["seal"]> {
  const { maker: _signature, timestamp, ...facts } = seal;
  return Object.freeze({
    ...facts,
    ...(maker ? { maker } : {}),
    ...(makerSignatureValid === undefined ? {} : { makerSignatureValid }),
    timestamp: !!timestamp,
    ...(timestampCheck ? { timestampCheck } : {})
  });
}

/**
 * @param error - Thrown value.
 * @param fallback - Text for non-errors.
 * @returns Chinese explanation.
 */
function message(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
