import { expect, it } from "vitest";
import { unzipSync, zipSync } from "fflate";
import { openOFDSource } from "../../preservation/source";
import { readOFDScene } from "../../scene/read/document";
import { testPng } from "../../scene/signatures/fixture";
import { unsignedPackage } from "../test-support/package";
import { createOFDTestSigner } from "../testing/signer";
import { createOFDTestSeal } from "../testing/seal";
import { verifyOFDSignatures } from "../verification/verify";
import { assembleOFDSignedData } from "./assemble/cms";
import { assembleOFDSealSignature } from "./assemble/ses";
import { completeOFDSignature, prepareOFDSignature } from "./prepare";

it("protects a visible SignedData appearance, reopens it, and appends a seal without changing the first signature", async () => {
  const signer = await createOFDTestSigner({ name: "签名外观", algorithm: "SM2" });
  const stamps = [{ document: "Doc_0/Document.xml", pageRef: "1", boundary: "30 40 36 12", clip: "0 0 36 12" }];
  const prepared = await prepareOFDSignature(unsignedPackage(), { type: "Sign", signatureMethod: signer.algorithm, stamps,
    appearance: { format: "png", data: testPng } });
  const appearance = [...prepared.references].find(path => path.endsWith("/Appearance.png"))!;
  expect(appearance).toBeTruthy();
  const signed = completeOFDSignature(prepared, await assembleOFDSignedData({ description: prepared.description, certificate: signer.certificate,
    algorithm: signer.algorithm, sign: signer.sign }));
  expect((await verifyOFDSignatures(signed)).signatures[0]).toMatchObject({ type: "Sign", status: "valid" });
  const source = openOFDSource(signed), scene = readOFDScene(source);
  expect(scene.diagnostics).toEqual(readOFDScene(openOFDSource(unsignedPackage())).diagnostics);
  expect(scene.pages[0]!.graphics.at(-1)).toMatchObject({ kind: "image", data: testPng, boundary: { x: 30, y: 40, width: 36, height: 12 }, stamp: { signaturePath: prepared.signaturePath } });
  const issued = await createOFDTestSeal({ name: "追加印章", maker: signer, users: [signer.certificate], picture: { type: "png", data: testPng }, width: 40, height: 40 });
  const next = await prepareOFDSignature(signed, { type: "Seal", signatureMethod: signer.algorithm, stamps });
  const twice = completeOFDSignature(next, await assembleOFDSealSignature({ description: next.description, seal: issued,
    certificate: signer.certificate, algorithm: signer.algorithm, sign: signer.sign, propertyInfo: `/${next.signaturePath}` }));
  expect((await verifyOFDSignatures(twice)).signatures.map(item => [item.type, item.status])).toEqual([["Sign", "valid"], ["Seal", "valid"]]);
  const tampered = unzipSync(twice); tampered[appearance] = Uint8Array.of(1, 2, 3);
  expect((await verifyOFDSignatures(zipSync(tampered))).signatures[0]!.status).toBe("modified");
});
