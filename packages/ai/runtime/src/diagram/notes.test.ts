import { expect, it, vi } from "vitest";
import { organizeWhiteboardNote } from "./notes";

const evidence = [{ kind: "text", bounds: [0, 0, 121, 30] as const, text: "周六两点", secret: "private" }];
const note = { title: "野餐", blocks: [{ kind: "paragraph", text: "周六两点集合", sources: [1, 1] }] };
const image = "data:image/png;base64,YWJj";
const signal = new AbortController().signal;

it("sends only allowed spatial facts and a single frozen raster without tools", async () => {
  const complete = vi.fn(async () => ({
    text: "\u0060\u0060\u0060json\n" + JSON.stringify(note) + "\n\u0060\u0060\u0060"
  }));
  const result = await organizeWhiteboardNote({ complete }, image, evidence, signal);
  expect(result.blocks[0]!.sources).toEqual([1]);
  const call = complete.mock.calls[0] as unknown as [Record<string, unknown>];
  expect(call[0].images).toEqual([{ mimeType: "image/png", data: "YWJj" }]);
  expect(call[0].prompt).toContain("周六两点");
  expect(call[0].prompt).not.toContain("private");
  expect(call[0]).not.toHaveProperty("tools");
});
it.each([{ sources: [0] }, { sources: [2] }, { sources: [] }, { kind: "script" }, { text: " " }, { sources: ["1"] }])(
  "rejects ungrounded or malformed output %j",
  async (patch) => {
    const value = { ...note, blocks: [{ ...note.blocks[0], ...patch }] };
    await expect(
      organizeWhiteboardNote({ complete: async () => ({ text: JSON.stringify(value) }) }, image, evidence, signal)
    ).rejects.toThrow();
  }
);
it("requests a literal reading without changing the default organization contract", async () => {
  const complete = vi.fn(async () => ({ text: JSON.stringify(note) }));
  await organizeWhiteboardNote({ complete }, image, evidence, signal, 262144, "transcript");
  expect(complete).toHaveBeenCalledWith(expect.objectContaining({
    system: expect.stringContaining("Preserve repeated lines")
  }));
});

it("ignores late results after cancellation", async () => {
  const controller = new AbortController();
  await expect(
    organizeWhiteboardNote(
      {
        complete: async () => {
          controller.abort();
          return { text: JSON.stringify(note) };
        }
      },
      image,
      evidence,
      controller.signal
    )
  ).rejects.toThrow();
});
