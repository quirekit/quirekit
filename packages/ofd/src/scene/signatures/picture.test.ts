import { describe, expect, it } from "vitest";
import { field, sequence, signedImage, testPng } from "./fixture";
import { readSealPicture } from "./picture";
import { SealFields } from "./der";

describe("bounded unverified seal images", () => {
  it.each([1, 4, 5])("reads explicit SES %s seal images and returns independent bytes", version => {
    const bytes = signedImage(testPng, "PNG", version, true), picture = readSealPicture(bytes, true);
    expect(picture).toMatchObject({ format: "png", width: 30, height: 20, data: testPng });
    picture.data.fill(0);
    expect(readSealPicture(bytes, true).data).toEqual(testPng);
  });
  it("accepts declared JPEG only when its container agrees", () => {
    const jpeg = Uint8Array.of(255, 216, 255, 224);
    expect(readSealPicture(signedImage(jpeg, "JPEG")).format).toBe("jpg");
    expect(() => readSealPicture(signedImage(jpeg, "png"))).toThrow(/签章图片/u);
  });
  it("does not find a picture by scanning arbitrary certificate bytes", () => {
    const envelope = sequence(sequence(field(2, [4]), sequence(field(4, signedImage(testPng)))), field(4, []), field(6, [42]), field(3, [0]));
    expect(() => readSealPicture(envelope)).toThrow(/签章/u);
  });
  it("rejects indefinite, nonminimal, truncated and oversized field encodings", () => {
    for (const bytes of [Uint8Array.of(48, 128), Uint8Array.of(48, 129, 1, 0), Uint8Array.of(48, 130, 0, 128),
      Uint8Array.of(48, 2, 2), Uint8Array.of(48, 133, 1, 0, 0, 0, 0), new Uint8Array(16 * 1024 * 1024 + 1)]) {
      expect(() => readSealPicture(bytes)).toThrow(/签章/u);
    }
    expect(() => readSealPicture(Uint8Array.from([...signedImage(testPng), 0]))).toThrow(/尾部/u);
  });
  it("bounds immediate field work without recursive traversal", () => {
    const bytes = sequence(...Array.from({ length: 4097 }, () => field(4, []))), reader = new SealFields(bytes);
    expect(() => reader.sequence(reader.field())).toThrow(/数量/u);
  });
});
