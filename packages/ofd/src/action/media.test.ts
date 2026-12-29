import { describe, expect, it } from "vitest";
import { OFDDocument, verifyOFDPackage } from "../index";
import { openOFDSource } from "../preservation";
import { readOFDScene } from "../scene";
import { loadCachedStandardSchemas } from "../conformance/node/cache";
import { inspectOFDConformance } from "../conformance";

const wav = Uint8Array.of(82,73,70,70,38,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,
  64,31,0,0,64,31,0,0,1,0,8,0,100,97,116,97,2,0,0,0,128,128);
const schemas = loadCachedStandardSchemas();

describe("standalone media registration and native playback actions", () => {
  it("writes independent sound resources without an image and preserves DO/PO defaults", async () => {
    const doc = OFDDocument.create(), data = wav.slice(), media = doc.embedMedia(data, "Audio");
    data.fill(0);
    doc.setOpenActions([{ type: "sound", media, volume: 0, repeat: true, synchronous: true }]);
    doc.addPage({ width: 100, height: 90 }).addAction({ type: "sound", media, synchronous: true });
    const written = await doc.save(), source = openOFDSource(written);
    expect(verifyOFDPackage(written).issues).toEqual([]);
    if (schemas) expect(inspectOFDConformance(written, schemas).issues).toEqual([]);
    const scene = readOFDScene(source);
    expect(scene.diagnostics).toEqual([]);
    const { documentActions, pageActions } = scene.pages[0]!;
    expect(documentActions).toMatchObject([{ type: "sound", volume: 0, repeat: true, synchronous: false }]);
    expect(pageActions).toMatchObject([{ type: "sound", volume: 100, repeat: false, synchronous: true }]);
    const sound = documentActions![0]!;
    if (sound.type !== "sound") throw new Error("Missing sound action.");
    expect(source.readEntry(sound.path)).toEqual(wav);
    expect(source.save()).toEqual(written);
  });

  it("checks resource kind, ownership and integer volume before writing", () => {
    const doc = OFDDocument.create(), other = OFDDocument.create();
    expect(() => doc.embedMedia(wav, "Video")).toThrow();
    expect(() => doc.embedMedia(new TextEncoder().encode("https://example.test"), "Audio")).toThrow();
    const media = doc.embedMedia(wav, "Audio");
    doc.addPage({ width: 100, height: 90 })
      .addAction({ type: "sound", media: other.embedMedia(wav, "Audio") })
      .addAction({ type: "sound", media, volume: 0.5 })
      .addAction({ type: "sound", media, volume: 101 })
      .addAction({ type: "movie", media });
    expect(doc.validate().map(issue => issue.code)).toEqual(["foreign-resource", "invalid-action", "invalid-action", "invalid-action"]);
  });
});
