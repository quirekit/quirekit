import { describe, expect, it } from "vitest";
import { OFDSourceDocument } from "../../preservation/source";
import { sm2Signer } from "../test-support/keys";
import { signedPackage } from "../test-support/package";
import { ofdSignaturesBrokenBy, readOFDSignatureProtection } from "./protection";

describe("readOFDSignatureProtection", () => {
  it("lists the files each signature protects, normalized like package entries", async () => {
    const source = OFDSourceDocument.open(await signedPackage(sm2Signer(5n)));
    expect(readOFDSignatureProtection(source)).toEqual([{ id: "1", signaturePath: "Doc_0/Signs/Sign_0/Signature.xml",
      paths: ["OFD.xml", "Doc_0/Document.xml", "Doc_0/PublicRes.xml", "Doc_0/Pages/Page_0/Content.xml"] }]);
  });

  it("predicts that editing a protected page breaks the signature, and that reverting the edit does not", async () => {
    const source = OFDSourceDocument.open(await signedPackage(sm2Signer(5n))).releaseSignatures();
    const protection = readOFDSignatureProtection(source), text = source.objects[0]!;
    expect(ofdSignaturesBrokenBy(protection, source.pendingEntryPaths()).size).toBe(0);
    const moved = source.withBoundaries([{ key: text.key, boundary: { ...text.boundary, x: text.boundary.x + 1 } }]);
    expect([...ofdSignaturesBrokenBy(protection, moved.pendingEntryPaths())]).toEqual(["Doc_0/Signs/Sign_0/Signature.xml"]);
    expect(ofdSignaturesBrokenBy(protection, moved.withBoundaries([{ key: text.key, boundary: text.boundary }]).pendingEntryPaths()).size).toBe(0);
  });

  it("does not predict a break for entries the signature leaves unprotected", async () => {
    const protection = readOFDSignatureProtection(OFDSourceDocument.open(await signedPackage(sm2Signer(5n))));
    expect(ofdSignaturesBrokenBy(protection, ["Doc_0/Annots/Page_0/Annotation.xml"]).size).toBe(0);
  });

  it("is empty for a document without signatures", () => {
    expect(readOFDSignatureProtection({ readEntry: () => new TextEncoder().encode(`<ofd:OFD xmlns:ofd="http://www.ofdspec.org/2016"><ofd:DocBody><ofd:DocRoot>Doc_0/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`) })).toEqual([]);
  });
});
