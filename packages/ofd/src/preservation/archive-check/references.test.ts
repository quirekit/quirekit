import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { createOFDArchive } from "../../package/archive";
import { openOFDSource } from "../index";
import { referenceFixture, referencedFiles } from "./test-support/references";

const ns = "http://www.ofdspec.org/2016";
const documentPath = "Doc_0/Document.xml";

/** @param options - Fixture options. @returns The 6.1 item of the package's archive check. */
function selfContained(options: Parameters<typeof referenceFixture>[0]) {
  return openOFDSource(createOFDArchive(referenceFixture(options))).inspectArchive().items.find(item => item.id === "self-contained")!;
}

describe("GB/T 42133 6.1 file references", () => {
  it("passes a package in which every kind of reference names a file it holds", () => {
    expect(selfContained({ signed: true, versions: true })).toMatchObject({ clause: "6.1", status: "pass", locations: [] });
  });

  it.each(referencedFiles)("reports a missing $kind file ($path) with the part that names it", ({ path, kind }) => {
    const item = selfContained({ missing: path, signed: true, versions: true });
    expect(item.status).toBe("fail");
    expect(item.locations).toHaveLength(1);
    expect(item.locations[0]).toContain(`：${kind} `);
  });

  it("counts web addresses and misplaced images as unbound even when a reader can show a file", () => {
    const entries = referenceFixture();
    entries.set("Doc_0/Attachs/Attachments.xml", entries.get("Doc_0/Attachs/Attachments.xml")!.replace("<ofd:FileLoc>note.txt</ofd:FileLoc>", "<ofd:FileLoc>https://example.com/note.txt</ofd:FileLoc>"));
    const web = openOFDSource(createOFDArchive(entries)).inspectArchive().items.find(item => item.id === "self-contained")!;
    expect(web.status).toBe("fail");
    expect(web.locations[0]).toContain("附件 https://example.com/note.txt");
    // A unique filename does not bind bytes to the declaration in a different directory.
    const lenient = referenceFixture();
    lenient.set("Doc_0/Images/image.png", lenient.get("Doc_0/Res/image.png")!);
    lenient.delete("Doc_0/Res/image.png");
    const source = openOFDSource(createOFDArchive(lenient));
    expect(source.findMisplacedEntry("Doc_0/Res/image.png")).toBe("Doc_0/Images/image.png");
    expect(source.inspectArchive().items.find(item => item.id === "self-contained")).toMatchObject({
      status: "fail", locations: [expect.stringMatching(/Doc_0\/DocumentRes.xml.*Doc_0\/Res\/image.png.*Doc_0\/Images\/image.png/u)]
    });
  });

  it("reports an external media location without stopping the remaining inspection", () => {
    const entries = referenceFixture();
    const path = "Doc_0/DocumentRes.xml";
    entries.set(path, entries.get(path)!.replace("image.png", "https://example.invalid/image.png"));
    const report = openOFDSource(createOFDArchive(entries)).inspectArchive();
    expect(report.items.find(item => item.id === "self-contained"))
      .toMatchObject({ status: "fail", locations: [expect.stringContaining("MediaFile=https://example.invalid/image.png")] });
    expect(report.items.some(item => item.id === "image-interpolation")).toBe(true);
  });

  it("does not treat a local file as backing a resource with an external BaseLoc", () => {
    const entries = referenceFixture();
    const path = "Doc_0/DocumentRes.xml";
    entries.set(path, entries.get(path)!.replace('BaseLoc="Res"', 'BaseLoc="https://example.invalid/Res"'));
    const report = openOFDSource(createOFDArchive(entries)).inspectArchive();
    expect(report.items.find(item => item.id === "self-contained")).toMatchObject({
      status: "fail", locations: [expect.stringContaining("BaseLoc=https://example.invalid/Res，MediaFile=image.png")]
    });
  });
});

/** @param entries - Source entries. @returns File reachability result for GB/T 42133 6.2.1 e. */
function reachability(entries: Map<string, string>) {
  return openOFDSource(createOFDArchive(entries)).inspectArchive().items.find(item => item.id === "unrelated-files")!;
}

/** @returns Standard-only package whose private tags and extension files are absent. */
function standardPackage() {
  const entries = referenceFixture();
  entries.set(documentPath, entries.get(documentPath)!.replace(/<ofd:(?:CustomTags|Extensions)>[^<]+<\/ofd:(?:CustomTags|Extensions)>/gu, ""));
  for (const path of [...entries.keys()]) {
    if (path.startsWith("Doc_0/Tags/") || path === "Doc_0/Extensions.xml" || path === "Doc_0/ext.dat") entries.delete(path);
  }
  return entries;
}

describe("GB/T 42133 6.2.1 e package reachability", () => {
  it("follows templates, resources, versions and signatures, including a reference back to the document", () => {
    const entries = referenceFixture({ signed: true, versions: true });
    const signature = "Doc_0/Signs/Sign_0/Signature.xml";
    entries.set(signature, entries.get(signature)!.replace("</ofd:References>",
      `<ofd:Reference FileRef="/signed-only.bin"><ofd:CheckValue>AA==</ofd:CheckValue></ofd:Reference></ofd:References>`));
    entries.set("signed-only.bin", "covered");
    expect(reachability(entries)).toMatchObject({ clause: "6.2.1 e", status: "pass", locations: [] });
  });

  it("reports an unlinked subtree even if its own references resolve", () => {
    const entries = standardPackage();
    entries.set("unrelated.xml", `<ofd:Res xmlns:ofd="${ns}" BaseLoc="."><ofd:MultiMedias><ofd:MultiMedia ID="1" Type="Image"><ofd:MediaFile>unrelated.png</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>`);
    entries.set("unrelated.png", "image data");
    const input = createOFDArchive(entries), source = openOFDSource(input);
    expect(source.inspectArchive().items.find(item => item.id === "unrelated-files"))
      .toMatchObject({ status: "fail", locations: ["unrelated.png", "unrelated.xml"] });
    expect(source.save()).toEqual(input);
  });

  it("ignores ZIP directory records and follows the implicit integrity signature without trusting its membership list", () => {
    const entries = standardPackage();
    entries.set("Doc_0/", "");
    entries.set("Doc_0/Res/", "");
    entries.set("OFDEntries.xml", `<ofd:DocEntries xmlns:ofd="${ns}" ID="1"><ofd:SignedValueLoc>/value.dat</ofd:SignedValueLoc>`
      + `<ofd:FileList><ofd:File ID="1" FileLoc="/OFD.xml"/><ofd:File ID="2" FileLoc="/unrelated.bin"/></ofd:FileList></ofd:DocEntries>`);
    entries.set("value.dat", "signature");
    entries.set("unrelated.bin", "extra");
    const input = zipSync(Object.fromEntries([...entries].map(([path, contents]) => [path, strToU8(contents)])));
    const source = openOFDSource(input), report = source.inspectArchive();
    expect(report.items.find(item => item.id === "unrelated-files")).toMatchObject({ status: "fail", locations: ["unrelated.bin"] });
    expect(report.items.find(item => item.id === "signatures")).toMatchObject({ status: "unverified", locations: ["OFDEntries.xml"] });
    expect(source.save()).toEqual(input);
  });

  it("withholds a disconnected-file finding when private data or an unreadable indexed part might refer to it", () => {
    const privateData = referenceFixture();
    privateData.set("unknown.bin", "opaque payload");
    expect(reachability(privateData)).toMatchObject({ status: "unverified", locations: expect.arrayContaining(["Doc_0/Tags/data.xml", "unknown.bin"]) });

    const unreadablePart = standardPackage();
    unreadablePart.set("Doc_0/Annots/Page_0/Annotation.xml", "<broken");
    unreadablePart.set("unknown.bin", "opaque payload");
    expect(reachability(unreadablePart)).toMatchObject({ status: "unverified", locations: ["Doc_0/Annots/Page_0/Annotation.xml", "unknown.bin"] });
  });

  it("follows structural XML with another extension and reserves case mismatches for review", () => {
    const entries = standardPackage();
    entries.set(documentPath, entries.get(documentPath)!.replace("DocumentRes.xml", "DocumentRes.DATA"));
    entries.set("Doc_0/DocumentRes.DATA", entries.get("Doc_0/DocumentRes.xml")!);
    entries.delete("Doc_0/DocumentRes.xml");
    expect(reachability(entries)).toMatchObject({ status: "pass", locations: [] });
    entries.set("Doc_0/Res/IMAGE.PNG", entries.get("Doc_0/Res/image.png")!);
    entries.delete("Doc_0/Res/image.png");
    expect(reachability(entries)).toMatchObject({ status: "unverified", locations: ["Doc_0/Res/IMAGE.PNG"] });
  });
});
