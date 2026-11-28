import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { OFDSourceDocument } from "../../preservation/source";
import { createOFDCryptoAlgorithms } from "../algorithms/registry";
import { sm3 } from "../algorithms/sm3";
import { rsaSigner, sm2Signer } from "../test-support/keys";
import { signedPackage } from "../test-support/package";
import { verifyOFDSignatures } from "./verify";

/** @param bytes - Package. @param edit - Entry rewrites; undefined removes. @returns Repacked package. */
function repack(bytes: Uint8Array, edit: Record<string, Uint8Array | undefined>): Uint8Array {
  const entries: Record<string, Uint8Array> = { ...unzipSync(bytes) };
  for (const [path, value] of Object.entries(edit)) { if (value) entries[path] = value; else delete entries[path]; }
  return zipSync(entries);
}

/** @param bytes - Package. @param path - Entry. @param from - Text. @param to - Replacement. @returns Repacked package. */
function replace(bytes: Uint8Array, path: string, from: string, to: string): Uint8Array {
  const text = new TextDecoder().decode(unzipSync(bytes)[path]);
  expect(text).toContain(from);
  return repack(bytes, { [path]: strToU8(text.replace(from, to)) });
}

const signer = sm2Signer(0x1234567890abcdefn);

describe("verifyOFDSignatures", () => {
  it("verifies an SM2 electronic seal and reports its signer, seal and stamp", async () => {
    const [result] = (await verifyOFDSignatures(await signedPackage(signer))).signatures;
    expect(result).toMatchObject({ id: "1", type: "Seal", status: "valid", format: "SES-V4", signatureValueValid: true, changes: [],
      signaturePath: "Doc_0/Signs/Sign_0/Signature.xml", seal: { name: "测试印章", id: "seal-1", makerSignatureValid: true },
      certificate: "unchecked", timestamp: false, stamps: [{ id: "1", pageRef: "1", boundary: "120 200 40 40" }] });
    expect(result!.signer?.subject).toBe("CN=测试签名人");
    expect(result!.seal).toMatchObject({ createdAt: "20260101000000Z", validFrom: "20260101000000Z", validTo: "20360101000000Z",
      maker: { subject: "CN=测试签名人", notAfter: "360101000000Z" } });
  });

  it("verifies detached CMS signatures with SM2 and RSA", async () => {
    for (const key of [signer, await rsaSigner()]) {
      const [result] = (await verifyOFDSignatures(await signedPackage(key, "cms"))).signatures;
      expect(result).toMatchObject({ type: "Sign", status: "valid", format: "CMS", signatureValueValid: true, signatureAlgorithm: key.algorithm });
    }
  });

  it("lists each protected file changed or removed after signing", async () => {
    const signed = await signedPackage(signer);
    const edited = repack(replace(signed, "Doc_0/Pages/Page_0/Content.xml", "签署正文", "改过的正文"), { "Doc_0/PublicRes.xml": undefined });
    const [result] = (await verifyOFDSignatures(edited)).signatures;
    expect(result).toMatchObject({ status: "modified", signatureValueValid: true, reason: "签名后有 2 个受保护文件被修改或删除。",
      changes: [{ path: "Doc_0/PublicRes.xml", kind: "missing" }, { path: "Doc_0/Pages/Page_0/Content.xml", kind: "changed" }] });
  });

  it("detects a changed signature description and a forged signature value", async () => {
    for (const format of ["ses", "cms"] as const) {
      const moved = replace(await signedPackage(signer, format), "Doc_0/Signs/Sign_0/Signature.xml", "120 200 40 40", "10 10 40 40");
      expect((await verifyOFDSignatures(moved)).signatures[0]).toMatchObject({ status: "modified",
        changes: [{ path: "Doc_0/Signs/Sign_0/Signature.xml", kind: "changed" }] });
    }
    const signed = await signedPackage(signer), value = unzipSync(signed)["Doc_0/Signs/Sign_0/SignedValue.dat"]!.slice();
    value[value.length - 5] = value[value.length - 5]! ^ 1;
    const [forged] = (await verifyOFDSignatures(repack(signed, { "Doc_0/Signs/Sign_0/SignedValue.dat": value }))).signatures;
    expect(forged).toMatchObject({ status: "modified", signatureValueValid: false, changes: [], reason: "签名值与签名描述不符，签名描述或签名值在签署后被改动。" });
  });

  it("reports unsupported algorithms and missing parts as unverifiable", async () => {
    const custom = await signedPackage(signer, "ses", "X-DIGEST");
    expect((await verifyOFDSignatures(custom)).signatures[0]).toMatchObject({ status: "unverifiable", reason: "不支持摘要算法 X-DIGEST。" });
    const missing = repack(await signedPackage(signer), { "Doc_0/Signs/Sign_0/SignedValue.dat": undefined });
    expect((await verifyOFDSignatures(missing)).signatures[0]).toMatchObject({ status: "unverifiable",
      reason: "缺少签名值文件 Doc_0/Signs/Sign_0/SignedValue.dat。" });
    const unlisted = repack(await signedPackage(signer), { "Doc_0/Signs/Signatures.xml": undefined });
    expect((await verifyOFDSignatures(unlisted)).signatures).toMatchObject([{ status: "unverifiable", reason: "缺少文件 Doc_0/Signs/Signatures.xml。" }]);
  });

  it("lets hosts add and replace algorithms", async () => {
    const custom = await signedPackage(signer, "ses", "X-DIGEST");
    const added = createOFDCryptoAlgorithms({ digests: [{ names: ["x-digest"], digest: sm3 }] });
    expect((await verifyOFDSignatures(custom, { algorithms: added })).signatures[0]?.status).toBe("valid");
    const calls: number[] = [];
    const replaced = createOFDCryptoAlgorithms({ verifiers: [{ names: ["1.2.156.10197.1.501"], verify: input => { calls.push(input.data.length); return false; } }] });
    expect((await verifyOFDSignatures(await signedPackage(signer), { algorithms: replaced })).signatures[0]).toMatchObject({ status: "modified", signatureValueValid: false });
    // The signer's signature, the seal maker's, and the self-signed test certificate's own issuer signature.
    expect(calls).toHaveLength(3);
    const bare = createOFDCryptoAlgorithms({ builtins: false });
    expect((await verifyOFDSignatures(await signedPackage(signer), { algorithms: bare })).signatures[0]?.status).toBe("unverifiable");
  });

  it("asks the host about certificate trust only for intact signatures", async () => {
    const requests: string[] = [];
    const check = (trusted: boolean) => ({ checkCertificate: (request: { certificate: { subject: string }; role?: string }) => {
      requests.push(`${request.role ?? "signer"} ${request.certificate.subject}`); return { trusted, ...(trusted ? {} : { reason: "证书已吊销。" }) };
    } });
    const signed = await signedPackage(signer);
    expect((await verifyOFDSignatures(signed, check(true))).signatures[0]).toMatchObject({ status: "valid", certificate: "trusted" });
    // An untrusted maker certificate is a notice (GB/T 38540 7.3 d 2); the signer's decision sets the result.
    expect((await verifyOFDSignatures(signed, check(false))).signatures[0]).toMatchObject({ status: "unverifiable", certificate: "untrusted", reason: "证书已吊销。",
      makerCertificateCheck: { trusted: false } });
    const detailed = await verifyOFDSignatures(signed, { checkCertificate: () => ({ trusted: false, chain: "valid" as const, revocation: "revoked" as const, detail: "OCSP" }) });
    expect(detailed.signatures[0]).toMatchObject({ certificate: "untrusted", certificateCheck: { chain: "valid", revocation: "revoked", detail: "OCSP" } });
    expect((await verifyOFDSignatures(signed)).signatures[0]?.certificateCheck).toBeUndefined();
    await verifyOFDSignatures(replace(signed, "Doc_0/Pages/Page_0/Content.xml", "签署正文", "改"), check(true));
    expect(requests).toEqual(["maker CN=测试签名人", "signer CN=测试签名人", "maker CN=测试签名人", "signer CN=测试签名人"]);
  });

  it("keeps signatures when editing is confirmed, and reports the edit as a change after signing", async () => {
    const bytes = await signedPackage(signer), source = OFDSourceDocument.open(bytes);
    expect(source.signatureLocked).toBe(true);
    const object = source.objects[0]!;
    expect(() => source.apply([{ type: "set-boundary", key: object.key, boundary: { ...object.boundary, x: 30 } }])).toThrow(/signature/i);
    const released = source.releaseSignatures();
    expect([released.signatureLocked, released.signatureStatus, source.signatureLocked, released.releaseSignatures()]).toEqual([false, "present-unverified", true, released]);
    const edited = released.apply([{ type: "set-boundary", key: object.key, boundary: { ...object.boundary, x: 30 } }]);
    expect(edited.planSave().changedEntries).toEqual(["Doc_0/Pages/Page_0/Content.xml"]);
    expect((await verifyOFDSignatures(edited)).signatures[0]).toMatchObject({ status: "modified", changes: [{ path: "Doc_0/Pages/Page_0/Content.xml" }] });
    const saved = unzipSync(edited.save()), original = unzipSync(bytes);
    for (const path of ["Doc_0/Signs/Signatures.xml", "Doc_0/Signs/Sign_0/Signature.xml", "Doc_0/Signs/Sign_0/SignedValue.dat"]) expect(saved[path]).toEqual(original[path]);
    const reopened = OFDSourceDocument.open(edited.save());
    expect(reopened.signatureLocked).toBe(true);
    expect((await verifyOFDSignatures(reopened)).signatures[0]?.status).toBe("modified");
  });
});
