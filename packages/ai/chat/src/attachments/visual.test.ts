import { expect, it, vi } from "vitest";
import { readAiChatAttachments } from "./read";

// Exercise the renderer lifetime here. The browser suite parses the actual image-only package.
vi.mock("./office", () => ({ readOffice: () => [{ name: "Slide 1", text: "" }] }));

it("accepts an image-only slide with a local renderer without saving the renderer or original file", async () => {
  const file = new File(["sample"], "sample.pptx");
  expect((await readAiChatAttachments([file])).rejected).toHaveLength(1);
  const render = vi.fn(async () => [{ data: "grid", mimeType: "image/png" }]);
  const { accepted } = await readAiChatAttachments([file], 0, () => render);
  expect(accepted).toHaveLength(1);
  const live = accepted[0]!;
  expect(live.visualOnly).toBe(true);
  expect(live.renderPages).toBe(render);
  expect(render).not.toHaveBeenCalled();
  expect(structuredClone(live).renderPages).toBeUndefined();
  expect(JSON.parse(JSON.stringify(live))).toEqual({ id: live.id, name: file.name, mediaType: live.mediaType, fingerprint: live.fingerprint,
    size: file.size, data: "", visualOnly: true, kind: "document", parts: [{ name: "Slide 1", text: "" }] });
});
