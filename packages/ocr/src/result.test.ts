import { describe, expect, it, vi } from "vitest";
import { ocrResultSchema, readOcrResult, recognizeOcr } from "./index";
import type { OcrImage, OcrResult } from "./types";

const image: OcrImage = { bytes: Uint8Array.of(1), mediaType: "image/png", width: 640, height: 480 };
const recognized: OcrResult = { version: 1, image: { width: 640, height: 480 }, regions: [
  { text: "仓库演练", bounds: { x: 21, y: 36, width: 125, height: 26 }, confidence: 0.91 },
  { text: "第二行" }
] };

describe("OCR provider contract", () => {
  it("accepts ordered JSON with or without geometry on the same image", async () => {
    const gateway = vi.fn(async () => readOcrResult(JSON.parse(JSON.stringify(recognized))));
    expect(await recognizeOcr({ recognize: gateway }, image)).toEqual(recognized);
    expect(gateway).toHaveBeenCalledWith(image, expect.any(AbortSignal));
    const textOnly: OcrResult = { ...recognized, regions: [{ text: "首行\n次行" }] };
    expect(await recognizeOcr({ recognize: async () => textOnly }, image)).toEqual(textOnly);
    expect(JSON.parse(JSON.stringify(ocrResultSchema)).properties.version.const).toBe(1);
  });

  it.each([
    { ...recognized, version: 2 },
    { ...recognized, regions: [{ text: " " }] },
    { ...recognized, regions: [{ text: "x", confidence: 90 }] },
    { ...recognized, regions: [{ text: "x", bounds: { x: 635, y: 0, width: 6, height: 10 } }] },
    { ...recognized, regions: [{ text: "x", bounds: { x: Infinity, y: 0, width: 1, height: 10 } }] }
  ])("rejects invalid provider output %#", value => {
    expect(() => readOcrResult(value)).toThrow(TypeError);
  });

  it("rejects a result referring to a different image size", async () => {
    await expect(recognizeOcr({ recognize: async () => recognized }, { ...image, width: 800 }))
      .rejects.toThrow("dimensions");
  });

  it("retains a detached result and discards results that complete after cancellation", async () => {
    const input = structuredClone(recognized);
    const retained = readOcrResult(input);
    expect(retained.regions[0]).not.toBe(input.regions[0]);
    expect(retained.regions[0]?.bounds).not.toBe(input.regions[0]?.bounds);
    const task = new AbortController();
    const pending = recognizeOcr({ recognize: async () => recognized }, image, task.signal);
    task.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
