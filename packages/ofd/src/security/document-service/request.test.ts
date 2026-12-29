import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { testPng } from "../../scene/signatures/fixture";
import { unsignedPackage } from "../test-support/package";
import { createOFDTestSigner } from "../testing/signer";
import { createOFDTestSeal } from "../testing/seal";
import { assembleOFDSealSignature } from "../signing/assemble/ses";
import { completeOFDSignature, prepareOFDSignature } from "../signing/prepare";
import type { OFDSignatureDraftOptions } from "../signing/types";
import { verifyOFDSignatures } from "../verification/verify";
import { requestOFDDocumentSeal } from "../index";

const stamp = { document: "Doc_0/Document.xml", pageRef: "1", boundary: "25 30 40 40" };
const page = "Doc_0/Pages/Page_0/Content.xml";
const bytes = unsignedPackage();
const signer = await createOFDTestSigner({ name: "整件测试" });
const maker = await createOFDTestSigner({ name: "制章测试" });
const options = { certificate: signer.certificate, algorithm: signer.algorithm };
const seal = await createOFDTestSeal({
  name: "整件测试",
  id: "expected-seal",
  maker,
  users: [signer.certificate],
  picture: { type: "png", data: testPng },
  width: 40,
  height: 40
});

/**
 * Simulates an external provider which controls all returned bytes.
 * @param original - Bytes to actually sign.
 * @param overrides - Changes in the provider's signature description.
 * @returns A cryptographically valid package.
 */
async function issue(
  original = bytes,
  overrides: Partial<OFDSignatureDraftOptions> = {}
): Promise<Uint8Array> {
  const prepared = await prepareOFDSignature(original, {
    type: "Seal",
    signatureMethod: signer.algorithm,
    stamps: [stamp],
    ...overrides
  });
  const value = await assembleOFDSealSignature({
    ...options,
    description: prepared.description,
    seal,
    sign: signer.sign,
    propertyInfo: `/${prepared.signaturePath}`
  });
  return completeOFDSignature(prepared, value);
}

/**
 * @param path - XML member.
 * @param transform - Producer change.
 * @returns Modified package.
 */
function edit(path: string, transform: (text: string) => string): Uint8Array {
  const files = unzipSync(bytes);
  files[path] = strToU8(transform(strFromU8(files[path]!)));
  return zipSync(files);
}

describe("whole-document seal acceptance", () => {
  it("binds the signer, service time, page and protected bytes, keeping both snapshots isolated", async () => {
    const response = await issue();
    const before = bytes.slice();
    const result = await requestOFDDocumentSeal(
      { bytes, stamp },
      {
        ...options,
        async sign(input) {
          expect(input).toMatchObject({
            pageNumber: 1,
            pageSize: { width: 210, height: 297 },
            boundary: { x: 25, y: 30 }
          });
          input.bytes.fill(0);
          return response;
        }
      }
    );
    expect(bytes).toEqual(before);
    expect(result.bytes).toEqual(response);
    response.fill(0);
    const verified = (await verifyOFDSignatures(result.bytes)).signatures[0]!;
    expect(verified).toMatchObject({
      id: result.signatureId,
      status: "valid",
      certificate: "unchecked"
    });
    expect(verified.signer?.der).toEqual(signer.certificate);
    expect(verified.seal?.maker?.der).toEqual(maker.certificate);
    expect(result.signedAt.toISOString().replace(/[-:T]/gu, "").slice(0, 14)).toBe(
      verified.signedAt?.slice(0, 14)
    );
  });

  it("checks the signed seal ID separately from the certificate and enforces both configured trust decisions", async () => {
    const original = zipSync({
      ...unzipSync(bytes),
      "Doc_0/Attachments/a.bin": new Uint8Array([1, 2, 3])
    });
    const response = await issue(original, { seal });
    const request = { bytes: original, stamp };
    const policy = {
      ...options,
      expectedSealId: "expected-seal",
      sign: async () => response,
      checkCertificate: () => ({ trusted: true })
    };
    const accepted = await requestOFDDocumentSeal(request, policy);
    expect(accepted.bytes).toEqual(response);
    expect(accepted.report.signatures[0]).toMatchObject({
      certificate: "trusted",
      makerCertificateCheck: { trusted: true },
      seal: { id: policy.expectedSealId }
    });
    await expect(
      requestOFDDocumentSeal(request, { ...policy, expectedSealId: "other-seal" })
    ).rejects.toThrow("印章标识");
    await expect(
      requestOFDDocumentSeal(request, {
        ...policy,
        checkCertificate({ role }) {
          if (role === "maker") throw new Error("No maker decision");
          return { trusted: true };
        }
      })
    ).rejects.toThrow();
  });

  it("refuses a different valid document, a different signer, omitted coverage and displaced or clipped stamps", async () => {
    const examples = [
      await issue(edit(page, xml => xml.replace("</ofd:Page>", "<!-- swapped --></ofd:Page>"))),
      await issue(edit("OFD.xml", xml => xml.replace(">a<", ">other<"))),
      await issue(zipSync({ ...unzipSync(bytes), "Doc_0/extra.txt": strToU8("additional") })),
      await issue(bytes, { protectAnnotations: false }),
      await issue(bytes, { stamps: [{ ...stamp, boundary: "26 30 40 40" }] }),
      await issue(bytes, { stamps: [{ ...stamp, clip: "0 0 10 10" }] }),
      await issue(bytes, { stamps: [stamp, stamp] }),
      await issue(bytes, { stamps: [{ ...stamp, pageRef: "8" }] }),
      await issue(bytes, { allowLaterSignatures: false })
    ];
    for (const candidate of examples) {
      expect((await verifyOFDSignatures(candidate)).signatures[0]?.status).toBe("valid");
      await expect(
        requestOFDDocumentSeal({ bytes, stamp }, { ...options, sign: async () => candidate })
      ).rejects.toThrow();
    }
    const valid = await issue();
    const sign = async () => valid;
    await expect(
      requestOFDDocumentSeal({ bytes, stamp }, { ...options, certificate: maker.certificate, sign })
    ).rejects.toThrow("签署人证书");
    await expect(
      requestOFDDocumentSeal(
        { bytes, stamp },
        { ...options, sign, checkCertificate: () => ({ trusted: false }) }
      )
    ).rejects.toThrow();
    const tampered = unzipSync(valid);
    tampered[page] = strToU8("<Page/>");
    await expect(
      requestOFDDocumentSeal({ bytes, stamp }, { ...options, sign: async () => zipSync(tampered) })
    ).rejects.toThrow();
    const reclassified = unzipSync(valid);
    const list = "Doc_0/Signs/Signatures.xml";
    reclassified[list] = strToU8(strFromU8(reclassified[list]!).replace('Type="Seal"', 'Type="Other"'));
    await expect(
      requestOFDDocumentSeal(
        { bytes, stamp },
        {
          ...options,
          sign: async () => zipSync(reclassified)
        }
      )
    ).rejects.toThrow("电子签章");
  });

  it("rejects unsafe requests before invoking the signer, including previously signed files", async () => {
    const sign = vi.fn(async () => bytes);
    const restricted = edit(stamp.document, xml =>
      xml.replace(
        "</ofd:Pages>",
        "</ofd:Pages><ofd:Permissions><ofd:Signature>false</ofd:Signature></ofd:Permissions>"
      )
    );
    const archived = edit("OFD.xml", xml => xml.replace('DocType="OFD"', 'DocType="OFD-A"'));
    const multi = edit("OFD.xml", xml => xml.replace(/<ofd:DocBody>.*<\/ofd:DocBody>/u, "$&$&"));
    const cases = [
      { bytes: restricted, stamp },
      { bytes: archived, stamp },
      { bytes: multi, stamp },
      { bytes: await issue(), stamp },
      { bytes, stamp: { ...stamp, boundary: "190 280 40 40" } },
      { bytes, stamp: { ...stamp, pageRef: "10" } },
      { bytes, stamp: { ...stamp, clip: "0 0 1 1" } },
      { bytes, stamp, signal: AbortSignal.abort() }
    ];
    for (const request of cases) {
      await expect(requestOFDDocumentSeal(request, { ...options, sign })).rejects.toThrow();
    }
    expect(sign).not.toHaveBeenCalled();
  });
});
