import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { verifyOFDSignatures } from "./verify";

// Pinned public samples fetched by `pnpm --filter @quirekit/ofd-reference corpus:fetch`; skipped when absent.
const root = process.env.OFD_CORPUS_ROOT ?? fileURLToPath(new URL("../../../../../tooling/ofd-reference/out/corpus/", import.meta.url));
const present = existsSync(join(root, "ofdrw-sign"));

/** Expected result per signature ID: status, then the changed protected files for `modified`. */
const expected: Record<string, Record<string, readonly [string, ...string[]]>> = {
  "ofdrw-converter/src/test/resources/1.ofd": { 2: ["valid"] },
  "ofdrw-converter/src/test/resources/999.ofd": { 1: ["valid"] },
  "ofdrw-converter/src/test/resources/V4RideRight.ofd": { s001: ["valid"] },
  "ofdrw-converter/src/test/resources/h.ofd": { s001: ["modified", "Doc_0/Signs/Signatures.xml"], s007: ["valid"] },
  "ofdrw-converter/src/test/resources/zsbk.ofd": { 2: ["modified", "Doc_0/Pages/Page_1/Content.xml", "Doc_0/Pages/Page_0/Content.xml"],
    4: ["modified", "Doc_0/Pages/Page_1/Content.xml", "Doc_0/Pages/Page_0/Content.xml"] },
  "ofdrw-converter/src/test/resources/发票示例.ofd": { 1: ["modified", "Doc_0/Document.xml"] },
  "ofdrw-converter/src/test/resources/testPathClip.ofd": { 1: ["valid"], 2: ["valid"] },
  "ofdrw-converter/src/test/resources/pdf-match/DigitalSign.ofd": { s001: ["unverifiable"] },
  "ofdrw-layout/src/test/resources/keyword.ofd": { 2: ["modified", "OFD.xml", "Doc_0/Document.xml", "Doc_0/Pages/Page_0/Content.xml"],
    4: ["modified", "Doc_0/Signs/Sign_3/Signature.xml", "OFD.xml", "Doc_0/Document.xml", "Doc_0/Pages/Page_0/Content.xml"] },
  "ofdrw-sign/src/test/resources/SESV1SignDoc.ofd": { s001: ["invalid"] },
  // Re-signed in 2026 with test certificates and seals that expired in 2022 (GB/T 38540 7.3 d, f).
  "ofdrw-sign/src/test/resources/SESV4SignDoc.ofd": { 1: ["invalid"] },
  "ofdrw-sign/src/test/resources/SESV5SignDoc.ofd": { 1: ["invalid"] },
  "ofdrw-sign/src/test/resources/GB35275PKCS9DigitalSign.ofd": { 1: ["invalid"] }
};

describe.skipIf(!present)("signature verification on the public sample corpus", () => {
  it.each(Object.entries(expected))("%s", async (file, signatures) => {
    const report = await verifyOFDSignatures(new Uint8Array(readFileSync(join(root, file))));
    expect(Object.fromEntries(report.signatures.map(signature => [signature.id,
      [signature.status, ...signature.changes.map(change => change.path)]]))).toEqual(signatures);
    // Real certificates declare their key usage; signing certificates allow digital signatures.
    for (const signature of report.signatures.filter(item => item.signer?.keyUsage)) expect(signature.signer!.keyUsage).toContain("digitalSignature");
    for (const signature of report.signatures.filter(item => item.status !== "unverifiable")) {
      expect(signature.signatureValueValid === true || signature.status === "modified").toBe(true);
      if (signature.type === "Seal") expect(signature.seal?.makerSignatureValid).toBe(true);
    }
  });
});
