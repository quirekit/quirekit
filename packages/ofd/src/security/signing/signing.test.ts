import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { verifySm2 } from "../algorithms/sm2";
import { createOFDSm2KeyPair, signOFDSm2 } from "../algorithms/sm2-sign";
import { sm3 } from "../algorithms/sm3";
import { readCertificate } from "../der/x509";
import { createOFDTestSeal } from "../testing/seal";
import { createOFDTestSigner, type OFDTestSigner } from "../testing/signer";
import { createOFDTestTimestamper } from "../testing/timestamp";
import { DerReader } from "../der/reader";
import { derBits, derOid, derSequence } from "../der/writer";
import { testPng } from "../../scene/signatures/fixture";
import { unsignedPackage } from "../test-support/package";
import { verifyOFDSignatures } from "../verification/verify";
import { assembleOFDSignedData } from "./assemble/cms";
import { assembleOFDSealSignature } from "./assemble/ses";
import { completeOFDSignature, prepareOFDSignature } from "./prepare";
import type { OFDSignatureDraftOptions } from "./types";

const document = "Doc_0/Document.xml";
const stamp = { document, pageRef: "1", boundary: "120 200 40 40" };

/** @param bytes - Package. @param signer - Key. @param options - Draft overrides. @returns Package signed with an electronic seal. */
async function seal(bytes: Uint8Array, signer: OFDTestSigner, options: Partial<OFDSignatureDraftOptions> = {}): Promise<Uint8Array> {
  const value = await createOFDTestSeal({ name: "测试印章", maker: signer, users: [signer.certificate], picture: { type: "png", data: testPng }, width: 40, height: 40 });
  const prepared = await prepareOFDSignature(bytes, { type: "Seal", signatureMethod: signer.algorithm, stamps: [stamp], ...options });
  return completeOFDSignature(prepared, await assembleOFDSealSignature({ description: prepared.description, seal: value, certificate: signer.certificate,
    algorithm: signer.algorithm, sign: signer.sign, propertyInfo: `/${prepared.signaturePath}` }));
}

/** @param bytes - Package. @param signer - Key. @param options - Draft overrides. @returns Package signed with SignedData. */
async function sign(bytes: Uint8Array, signer: OFDTestSigner, options: Partial<OFDSignatureDraftOptions> = {}): Promise<Uint8Array> {
  const prepared = await prepareOFDSignature(bytes, { type: "Sign", signatureMethod: signer.algorithm, ...options });
  return completeOFDSignature(prepared, await assembleOFDSignedData({ description: prepared.description, certificate: signer.certificate,
    algorithm: signer.algorithm, sign: signer.sign }));
}

describe("OFD signing", () => {
  it("signs SM2 with software keys that verify", () => {
    const keys = createOFDSm2KeyPair(), message = strToU8("签名原文");
    const publicKey = { algorithm: "1.2.840.10045.2.1", parameters: "1.2.156.10197.1.301", key: keys.publicKey, spki: new Uint8Array() };
    expect(verifySm2({ data: message, signature: signOFDSm2(message, keys.privateKey), publicKey })).toBe(true);
    expect(verifySm2({ data: strToU8("改过"), signature: signOFDSm2(message, keys.privateKey), publicKey })).toBe(false);
  });

  it("writes a seal signature with its appearance that verifies, labelled as a test", async () => {
    const signer = await createOFDTestSigner({ name: "甲方" }), signed = await seal(unsignedPackage(), signer);
    expect(readCertificate(signer.certificate)).toMatchObject({ subject: "O=QuireKit 测试, CN=甲方（测试证书）", keyUsage: ["digitalSignature", "nonRepudiation"] });
    const [result] = (await verifyOFDSignatures(signed)).signatures;
    expect(result).toMatchObject({ id: "s001", type: "Seal", status: "valid", format: "SES-V4", seal: { name: "测试印章（测试）", makerSignatureValid: true },
      stamps: [{ id: "s001-1", pageRef: "1", boundary: "120 200 40 40" }] });
    const entries = unzipSync(signed), text = new TextDecoder().decode(entries["Doc_0/Signs/Sign_0/Signature.xml"]);
    expect(new TextDecoder().decode(entries["OFD.xml"])).toContain("<ofd:Signatures>Doc_0/Signs/Signatures.xml</ofd:Signatures></ofd:DocBody>");
    expect(text).toContain('FileRef="/OFD.xml"');
    expect(text).not.toContain("Signatures.xml");
  });

  it("writes the field values GB/T 35275-2026 and GB/T 38540 give", async () => {
    const signer = await createOFDTestSigner({ name: "甲方" });
    const signed = unzipSync(await sign(await seal(unsignedPackage(), signer), signer));
    // SignedData > signerInfos > SignerInfo > version.
    const cms = new DerReader(signed["Doc_0/Signs/Sign_1/SignedValue.dat"]!), data = cms.children(cms.children(cms.children(cms.root(), 48)[1], 160)[0], 48);
    expect([cms.integer(data[0]), cms.integer(cms.children(cms.children(data.at(-1), 49)[0], 48)[0])]).toEqual([1n, 2n]);
    // SES_Signature > TBS_Sign > SESeal > SES_SealInfo > picture > type.
    const ses = new DerReader(signed["Doc_0/Signs/Sign_0/SignedValue.dat"]!), tbs = ses.children(ses.children(ses.root(), 48)[0], 48);
    const info = ses.children(ses.children(tbs[1], 48)[0], 48);
    expect(ses.text(ses.children(info[3], 48)[0])).toBe("PNG");
  });

  it("keeps both signatures valid when a second party signs later, chaining the first", async () => {
    const first = await createOFDTestSigner({ name: "甲方" }), second = await createOFDTestSigner({ name: "乙方", algorithm: "RSA" });
    const once = await seal(unsignedPackage(), first), twice = await sign(once, second);
    const report = await verifyOFDSignatures(twice);
    expect(report.signatures.map(item => [item.id, item.type, item.status, item.format])).toEqual([["s001", "Seal", "valid", "SES-V4"], ["s002", "Sign", "valid", "CMS"]]);
    const before = unzipSync(once), after = unzipSync(twice);
    for (const path of Object.keys(before).filter(path => path !== "Doc_0/Signs/Signatures.xml")) expect(after[path]).toEqual(before[path]);
    const description = new TextDecoder().decode(after["Doc_0/Signs/Sign_1/Signature.xml"]);
    expect(description).toContain('FileRef="/Doc_0/Signs/Sign_0/SignedValue.dat"');
    expect(new TextDecoder().decode(after["Doc_0/Signs/Signatures.xml"])).toContain('<ofd:MaxSignId>s002</ofd:MaxSignId>');
  });

  it("lets a final signature forbid later ones, which then invalidate it", async () => {
    const signer = await createOFDTestSigner({ name: "甲方" });
    const final = await seal(unsignedPackage(), signer, { allowLaterSignatures: false }), more = await sign(final, signer);
    expect((await verifyOFDSignatures(final)).signatures[0]?.status).toBe("valid");
    expect((await verifyOFDSignatures(more)).signatures.map(item => [item.status, item.changes.map(change => change.path)]))
      .toEqual([["modified", ["Doc_0/Signs/Signatures.xml"]], ["valid", []]]);
  });

  it("leaves annotations open when asked, and keeps the relative signature tied to its base", async () => {
    const signer = await createOFDTestSigner({ name: "甲方" }), other = await createOFDTestSigner({ name: "丙方" });
    const open = await sign(unsignedPackage(), signer, { protectAnnotations: false });
    const entries = unzipSync(open);
    entries["Doc_0/Annots/Page_0/Annotation.xml"] = strToU8('<ofd:PageAnnot xmlns:ofd="http://www.ofdspec.org/2016"><!-- 批注 --></ofd:PageAnnot>');
    expect((await verifyOFDSignatures(zipSync(entries))).signatures[0]?.status).toBe("valid");
    const countersigned = await sign(open, other, { relative: "s001" });
    const subjects = new Map([[readCertificate(signer.certificate).subject, false], [readCertificate(other.certificate).subject, true]]);
    const report = await verifyOFDSignatures(countersigned, { checkCertificate: ({ certificate }) => ({ trusted: subjects.get(certificate.subject)! }) });
    expect(report.signatures.map(item => [item.status, item.relative, item.reason])).toEqual([["unverifiable", undefined, "签名者证书不受信任。"],
      ["unverifiable", "s001", "所依附的签名 s001 未通过验证。"]]);
    await expect(sign(open, other, { relative: "s009" })).rejects.toThrow("依附的签名 s009 不存在。");
  });

  it("checks the certificate path up to a host-supplied issuer, and reports a forged one", async () => {
    const root = await createOFDTestSigner({ name: "根" }), signer = await createOFDTestSigner({ name: "甲方" });
    const issued = await issueTestCertificate(root, signer);
    const signed = await sign(unsignedPackage(), { ...signer, certificate: issued });
    expect((await verifyOFDSignatures(signed)).signatures[0]?.certificatePath).toMatchObject({ status: "incomplete", certificates: 1 });
    expect((await verifyOFDSignatures(signed, { issuers: [root.certificate] })).signatures[0]?.certificatePath).toEqual({ status: "complete", certificates: 2 });
    const impostor = await createOFDTestSigner({ name: "根" });
    expect((await verifyOFDSignatures(signed, { issuers: [impostor.certificate] })).signatures[0]?.certificatePath).toMatchObject({ status: "broken" });
  });

  it("carries timestamp tokens in seals and SignedData", async () => {
    const signer = await createOFDTestSigner({ name: "甲方" }), timestamp = createOFDTestTimestamper(await createOFDTestSigner({ name: "时间戳", timestamping: true }));
    const value = await createOFDTestSeal({ name: "印", maker: signer, users: [signer.certificate], picture: { type: "png", data: testPng }, width: 40, height: 40 });
    let prepared = await prepareOFDSignature(unsignedPackage(), { type: "Seal", signatureMethod: signer.algorithm, stamps: [stamp] });
    const sealed = completeOFDSignature(prepared, await assembleOFDSealSignature({ description: prepared.description, seal: value, certificate: signer.certificate,
      algorithm: signer.algorithm, sign: signer.sign, propertyInfo: `/${prepared.signaturePath}`, timestamp }));
    prepared = await prepareOFDSignature(sealed, { type: "Sign", signatureMethod: signer.algorithm });
    const both = completeOFDSignature(prepared, await assembleOFDSignedData({ description: prepared.description, certificate: signer.certificate,
      algorithm: signer.algorithm, sign: signer.sign, timestamp }));
    const report = await verifyOFDSignatures(both);
    expect(report.signatures.map(item => [item.status, item.timestamp, item.timestampCheck?.valid, item.timestampCheck?.authority?.subject, item.certificatePath?.status]))
      .toEqual([["valid", true, true, "O=QuireKit 测试, CN=时间戳（测试证书）", "complete"], ["valid", true, true, "O=QuireKit 测试, CN=时间戳（测试证书）", "complete"]]);
    expect(report.signatures[0]?.timestampCheck?.time).toMatch(/^\d{14}Z$/u);
    // A token over another signature value fails GB/T 38540 7.3 h) and makes the signature invalid.
    const foreign = await assembleOFDSignedData({ description: prepared.description, certificate: signer.certificate, algorithm: signer.algorithm, sign: signer.sign,
      timestamp: () => timestamp(new Uint8Array([1, 2, 3])) });
    expect((await verifyOFDSignatures(completeOFDSignature(prepared, foreign))).signatures[1]).toMatchObject({ status: "invalid",
      reason: "时间戳无效：时间戳不是针对这个签名值的。", timestampCheck: { valid: false } });
  });

  it("reads and checks the timestamp a version 5 seal carries over its maker's signature (GM/T 0031-2025)", async () => {
    const signer = await createOFDTestSigner({ name: "甲方" }), timestamp = createOFDTestTimestamper(await createOFDTestSigner({ name: "时间戳", timestamping: true }));
    /** @param stampSeal - Seal timestamp source. @returns Verification of a version 5 seal signed with it. */
    const sealed = async (stampSeal?: (signature: Uint8Array) => Promise<Uint8Array>) => {
      const value = await createOFDTestSeal({ name: "印", maker: signer, users: [signer.certificate], picture: { type: "png", data: testPng }, width: 40, height: 40,
        version: 5, ...(stampSeal ? { timestamp: stampSeal } : {}) });
      const prepared = await prepareOFDSignature(unsignedPackage(), { type: "Seal", signatureMethod: signer.algorithm, stamps: [stamp] });
      return (await verifyOFDSignatures(completeOFDSignature(prepared, await assembleOFDSealSignature({ description: prepared.description, seal: value,
        certificate: signer.certificate, algorithm: signer.algorithm, sign: signer.sign, propertyInfo: `/${prepared.signaturePath}` })))).signatures[0];
    };
    expect(await sealed(timestamp)).toMatchObject({ status: "valid", format: "SES-V5",
      seal: { makerSignatureValid: true, timestamp: true, timestampCheck: { valid: true, authority: { subject: "O=QuireKit 测试, CN=时间戳（测试证书）" } } } });
    expect((await sealed())?.seal).toMatchObject({ timestamp: false });
    expect((await sealed())?.seal?.timestampCheck).toBeUndefined();
    // The seal timestamp is reported but does not decide the status until the standard's own rule is confirmed.
    expect(await sealed(() => timestamp(new Uint8Array([1, 2, 3])))).toMatchObject({ status: "valid",
      seal: { timestamp: true, timestampCheck: { valid: false, reason: "时间戳不是针对这个签名值的。" } } });
  });

  it("applies the GB/T 38540 7.3 rules: listed signer, seal validity and timestamp order", async () => {
    const signer = await createOFDTestSigner({ name: "甲方" }), other = await createOFDTestSigner({ name: "乙方" });
    /** @param user - Listed signer. @param signedAt - Signing time. @param timestamp - Token source. @returns Verification of the one seal. */
    const sealed = async (user: OFDTestSigner, signedAt?: Date, timestamp?: (signature: Uint8Array) => Promise<Uint8Array>) => {
      const value = await createOFDTestSeal({ name: "印", maker: signer, users: [user.certificate], picture: { type: "png", data: testPng }, width: 40, height: 40 });
      const prepared = await prepareOFDSignature(unsignedPackage(), { type: "Seal", signatureMethod: signer.algorithm, stamps: [stamp] });
      const bytes = completeOFDSignature(prepared, await assembleOFDSealSignature({ description: prepared.description, seal: value, certificate: signer.certificate,
        algorithm: signer.algorithm, sign: signer.sign, propertyInfo: `/${prepared.signaturePath}`, ...(signedAt ? { signedAt } : {}), ...(timestamp ? { timestamp } : {}) }));
      return (await verifyOFDSignatures(bytes)).signatures[0];
    };
    expect(await sealed(other)).toMatchObject({ status: "invalid", reason: "签章者证书不在电子印章的签章者证书列表中。" });
    const later = new Date(Date.now() + 3 * 365 * 24 * 3600_000);
    expect(await sealed(signer, later)).toMatchObject({ status: "invalid", reason: "签章时间不在电子印章有效期内。" });
    // The token is issued now, before a signing time an hour ahead.
    const timestamper = createOFDTestTimestamper(await createOFDTestSigner({ name: "时间戳", timestamping: true }));
    expect(await sealed(signer, new Date(Date.now() + 3600_000), timestamper)).toMatchObject({ status: "invalid", reason: "签章时间晚于时间戳时间。" });
    // GB/T 20520 7.1.1 i): the authority's certificate must declare the timestamping purpose.
    const plain = createOFDTestTimestamper(await createOFDTestSigner({ name: "无用途的时间戳" }));
    expect(await sealed(signer, undefined, plain)).toMatchObject({ status: "invalid", reason: "时间戳无效：时间戳机构证书没有声明时间戳用途。" });
  });

  it("judges validity at the signing time, so a document signed before its certificate expired stays valid", async () => {
    // GB/T 38540 7.3 e) 3) sends an expired certificate to step f), which compares validity with the signing time;
    // 7.3 d) 1) likewise judges the seal against the signing time. Certificate and seal here ran from two years ago to one year ago.
    const year = 365 * 24 * 3600_000, from = new Date(Date.now() - 2 * year), signedAt = new Date(Date.now() - 1.5 * year);
    const signer = await createOFDTestSigner({ name: "历史签署人", validFrom: from });
    const value = await createOFDTestSeal({ name: "历史印章", maker: signer, users: [signer.certificate], picture: { type: "png", data: testPng }, width: 40, height: 40, validFrom: from });
    const prepared = await prepareOFDSignature(unsignedPackage(), { type: "Seal", signatureMethod: signer.algorithm, stamps: [stamp] });
    const bytes = completeOFDSignature(prepared, await assembleOFDSealSignature({ description: prepared.description, seal: value, certificate: signer.certificate,
      algorithm: signer.algorithm, sign: signer.sign, propertyInfo: `/${prepared.signaturePath}`, signedAt }));
    const result = (await verifyOFDSignatures(bytes)).signatures[0]!;
    expect(result).toMatchObject({ status: "valid" });
    // The certificate has expired by now; that is a notice for the reader, not a failure.
    expect(Date.parse(result.signer!.notAfter.replace(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/u, "20$1-$2-$3T$4:$5:$6Z"))).toBeLessThan(Date.now());
  });

  it("hands services the description digest and rejects stamps of another document", async () => {
    const prepared = await prepareOFDSignature(unsignedPackage(), { type: "Sign", signatureMethod: "1.2.156.10197.1.501" });
    expect([prepared.digest, prepared.digestMethod, prepared.references[0]]).toEqual([sm3(prepared.description), "1.2.156.10197.1.401", "OFD.xml"]);
    await expect(prepareOFDSignature(unsignedPackage(), { type: "Seal", signatureMethod: "1.2.156.10197.1.501", stamps: [{ ...stamp, document: "Doc_1/Document.xml" }] }))
      .rejects.toThrow("与签署的文档 Doc_0/Document.xml 不一致");
    await expect(prepareOFDSignature(unsignedPackage(), { type: "Sign", signatureMethod: "1.2.3" })).rejects.toThrow("摘要算法");
    expect(() => completeOFDSignature(prepared, new Uint8Array())).toThrow("签名服务没有返回签名值。");
  });
});

/**
 * Re-issues a test signer's certificate under another test signer, so the path has a separate root.
 * @param issuer - Issuing test signer. @param subject - Test signer whose key the certificate carries. @returns DER certificate.
 */
async function issueTestCertificate(issuer: OFDTestSigner, subject: OFDTestSigner): Promise<Uint8Array> {
  const parse = (bytes: Uint8Array) => { const reader = new DerReader(bytes); return { reader, tbs: reader.children(reader.children(reader.root(), 48)[0], 48) }; };
  const own = parse(subject.certificate), parent = parse(issuer.certificate);
  // tbsCertificate: [0] version, serial, algorithm, issuer, validity, subject, subjectPublicKeyInfo, [3] extensions.
  const fields = own.tbs.map((field, index) => index === 3 ? parent.reader.encoded(parent.tbs[5]!) : own.reader.encoded(field));
  const tbs = derSequence(...fields), algorithm = derSequence(derOid(issuer.algorithm));
  return derSequence(tbs, algorithm, derBits(await issuer.sign(tbs)));
}
