import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { OFDDocument } from "../../document";
import { openOFDSource } from "../../preservation";
import { readOFDScene } from "../read/document";
import { OFDSceneReader } from "../reader";
import { field, sequence, signatureFixture, signedImage, testPng } from "./fixture";

describe("signature appearance projection", () => {
  it.each([1, 4, 5])("projects SES %s image appearance only onto the referenced page without editable keys", version => {
    const bytes = signatureFixture(signedImage(testPng, "png", version));
    const source = openOFDSource(bytes), scene = readOFDScene(source);
    expect(scene.pages[0]!.graphics).toHaveLength(1);
    expect(scene.pages[0]!.graphics[0]).toMatchObject({ kind: "image", mime: "image/png", data: testPng,
      boundary: { x: 90, y: 8, width: 30, height: 20 }, ctm: [30, 0, 0, 20, 0, 0] });
    expect(scene.pages[0]!.graphics[0]!.key).toBeUndefined();
    // The appearance names its StampAnnot, so a host can draw the seal alone.
    expect(scene.pages[0]!.graphics[0]!.stamp).toEqual({ signaturePath: "Signatures/One/Signature.xml", id: "s1" });
    expect(scene.pages[1]!.graphics).toHaveLength(0);
    expect(scene.diagnostics).toEqual([]);
    expect(source.signatureStatus).toBe("present-unverified");
    expect(source.save()).toEqual(bytes);
  });

  it("reuses the OFD reader for vector seals with isolated identities and boundary-local clipping", async () => {
    const seal = OFDDocument.create(), page = seal.addPage({ width: 15, height: 10 });
    page.drawPath({ boundary: { x: 0, y: 0, width: 15, height: 10 }, commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 15, y: 10 }], strokeColor: { value: [255, 0, 0] } });
    const source = openOFDSource(signatureFixture(signedImage(await seal.save(), "ofd"), 'PageRef="2" Boundary="90 8 30 20" Clip="5 2 10 8"'));
    const scene = readOFDScene(source), graphic = scene.pages[1]!.graphics[0];
    expect(scene.pages[0]!.graphics).toHaveLength(0);
    expect(graphic).toMatchObject({ kind: "group", ctm: [2, 0, 0, 2, 0, 0],
      clips: [{ transformed: false, areas: [{ boundary: { x: 5, y: 2, width: 10, height: 8 } }] }] });
    if (graphic?.kind !== "group") throw new Error("Missing vector seal");
    expect(graphic.children[0]!.kind).toBe("path");
    expect(graphic.children[0]!.key).toBeUndefined();
  });

  it.each([Uint8Array.of(48, 128, 0, 0), Uint8Array.of(48, 132, 255, 255, 255, 255),
    signedImage(testPng, "png", 7), signedImage(testPng, "svg"), sequence(field(4, testPng))])
  ("diagnoses unsupported or malformed appearance without hiding the page", bytes => {
    const original = signatureFixture(bytes), source = openOFDSource(original), scene = readOFDScene(source);
    expect(scene.pages).toHaveLength(2);
    expect(scene.pages[0]!.graphics).toHaveLength(0);
    expect(scene.diagnostics.some(item => item.message.includes("签章"))).toBe(true);
    expect(source.save()).toEqual(original);
  });

  it("invalidates appearance dependencies when a signature location or image changes", () => {
    const bytes = signatureFixture(signedImage(testPng)), source = openOFDSource(bytes), reader = new OFDSceneReader();
    const first = reader.read(source), entries = unzipSync(bytes), path = "Signatures/One/Signature.xml";
    entries[path] = strToU8(strFromU8(entries[path]!).replace('Boundary="90 8', 'Boundary="80 8'));
    const moved = reader.read(openOFDSource(zipSync(entries)));
    expect(moved.pages[0]!.graphics[0]!.boundary.x).toBe(80);
    expect(moved.pages[0]).not.toBe(first.pages[0]);
    entries["data/appearance.dat"] = new Uint8Array(signedImage(testPng, "unsupported"));
    const changed = reader.read(openOFDSource(zipSync(entries)));
    expect(changed.pages[0]!.graphics).toHaveLength(0);
    expect(changed.diagnostics.some(item => item.message.includes("签章"))).toBe(true);
    expect(reader.read(source)).toEqual(first);
  });

  it("reads an explicit seal path and contains a damaged signature alongside a valid one", () => {
    const bytes = signatureFixture(signedImage(testPng, "png", 4, true)), entries = unzipSync(bytes);
    const path = "Signatures/One/Signature.xml";
    entries[path] = strToU8(strFromU8(entries[path]!).replace("</SignedInfo>", '<Seal><BaseLoc>../../data/appearance.dat</BaseLoc></Seal></SignedInfo>'));
    entries["Signatures/List.xml"] = strToU8(strFromU8(entries["Signatures/List.xml"]!).replace('<Signature ID="s1"', '<Signature ID="missing" BaseLoc="missing.xml"/><Signature ID="s1"'));
    const source = openOFDSource(zipSync(entries)), scene = readOFDScene(source);
    expect(scene.pages[0]!.graphics[0]!.kind).toBe("image");
    expect(scene.diagnostics.some(item => item.message.includes("missing.xml"))).toBe(true);
  });

  it("keeps signature page references scoped to their document", () => {
    const bytes = signatureFixture(signedImage(testPng)), entries = unzipSync(bytes);
    entries["Other/Document.xml"] = strToU8(strFromU8(entries["Doc/Document.xml"]!).replace('<Page ID="2" BaseLoc="P2.xml"/>', ""));
    entries["Other/P1.xml"] = entries["Doc/P1.xml"]!;
    entries["OFD.xml"] = strToU8(strFromU8(entries["OFD.xml"]!).replace("</OFD>", "<DocBody><DocRoot>Other/Document.xml</DocRoot></DocBody></OFD>"));
    const scene = readOFDScene(openOFDSource(zipSync(entries)));
    expect(scene.pages.map(page => page.graphics.length)).toEqual([1, 0, 0]);
  });

  it("rejects recursive signed OFD pictures while retaining all outer content", () => {
    const nested = signatureFixture(signedImage(testPng));
    const scene = readOFDScene(openOFDSource(signatureFixture(signedImage(nested, "ofd"))));
    expect(scene.pages).toHaveLength(2);
    expect(scene.pages[0]!.graphics).toHaveLength(0);
    expect(scene.diagnostics.some(item => item.message.includes("嵌套签章"))).toBe(true);
  });
});
