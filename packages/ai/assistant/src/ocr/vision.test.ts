import { expect, it, vi } from "vitest";
import { visionOcr } from "./vision";

const image = { bytes: new Uint8Array(24577).fill(65), width: 400, height: 200, mediaType: "image/png" } as const;

it("sends one raster and keeps only validated page evidence", async () => {
  const complete = vi.fn(async () => ({ text: '{"regions":[{"text":"报告"},{"text":"A"}]}' }));
  const signal = new AbortController().signal;
  const result = await visionOcr({ complete }).recognize(image, signal);
  expect(complete).toHaveBeenCalledWith(expect.objectContaining({ signal,
    images: [{ mimeType: image.mediaType, data: btoa("A".repeat(24577)) }] }));
  expect(result.regions).toEqual([{ text: "报告" }, { text: "A" }]);
});

it.each(["not JSON", "{}", '{"regions":[{"text":"x","bounds":{"x":400,"y":0,"width":1,"height":1}}]}'])(
  "rejects invalid OCR evidence %s", async text => {
    await expect(visionOcr({ complete: async () => ({ text }) }).recognize(image, new AbortController().signal)).rejects.toThrow();
  });

it("drops the response after cancellation", async () => {
  const task = new AbortController();
  const provider = visionOcr({ complete: async () => {
    task.abort();
    return { text: '{"regions":[]}' };
  } });
  await expect(provider.recognize(image, task.signal)).rejects.toMatchObject({ name: "AbortError" });
});
