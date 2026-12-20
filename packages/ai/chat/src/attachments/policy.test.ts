import { expect, it, vi } from "vitest";
import { readAiChatAttachments } from "./read";
import { attachmentIssue, pickerAccept } from "./policy";

it("enforces host and per-model restrictions on both fresh and restored files", async () => {
  const options = { accept: [".txt"], maxFiles: 2, maxFileSize: 4, maxTotalSize: 5, models: { small: { maxFiles: 1 } } };
  const a = new File(["abc"], "a.TXT");
  const b = new File(["def"], "b.txt");
  const result = await readAiChatAttachments([a, b, new File(["a"], "x.md"), new File(["12345"], "c.txt")], 0, undefined, { options });
  expect(result.accepted.map(item => item.name)).toEqual(["a.TXT"]);
  expect(result.rejected.map(item => item.reason)).toEqual(["total-size", "unsupported", "too-large"]);
  expect(pickerAccept(options)).toBe(".txt");
  expect(attachmentIssue([...result.accepted, ...result.accepted], options, "small")).toBe("too-many");
  expect((await readAiChatAttachments([b], 0, undefined, { options, existing: result.accepted })).rejected[0]?.reason).toBe("total-size");
});

it("parses custom file types once, reuses the text by content and honours cancellation", async () => {
  const parse = vi.fn(async (file: File) => [{ name: "Data", text: await file.text() }]);
  const options = { parsers: [{ accept: [".qk"], parse }] };
  const file = new File(["first"], "data.qk");
  const first = await readAiChatAttachments([file, file], 0, undefined, { options });
  expect(first.accepted).toHaveLength(1);
  expect(first.rejected[0]?.reason).toBe("duplicate");
  const again = await readAiChatAttachments([file, new File(["other"], "data.qk")], 0, undefined, { options, cache: first.accepted });
  expect(again.accepted.map(item => item.parts?.[0]?.text)).toEqual(["first", "other"]);
  expect(parse).toHaveBeenCalledTimes(2);
  await expect(readAiChatAttachments([file], 0, undefined, { options, signal: AbortSignal.abort() })).rejects.toThrow();
});

it("does not send files to a remote parser without explicit approval", async () => {
  const parse = vi.fn(async () => [{ name: "data", text: "ok" }]);
  const options = { parsers: [{ accept: [".qk"], remote: true, parse }] };
  const file = new File(["raw"], "data.qk");
  expect((await readAiChatAttachments([file], 0, undefined, { options })).accepted).toHaveLength(0);
  expect(parse).not.toHaveBeenCalled();
  const approved = { ...options, allowRemote: async () => true };
  expect((await readAiChatAttachments([file], 0, undefined, { options: approved })).accepted).toHaveLength(1);
});

it("recognizes only empty pages in small batches and reuses successful OCR without persisting a renderer", async () => {
  const parse = async () => Array.from({ length: 6 }, (_, i) => ({ name: String(i + 1), text: i === 1 ? "original" : "" }));
  const render = vi.fn(async (pages: readonly number[]) => pages.map(page => ({ data: btoa(String(page)), mimeType: "image/png" })));
  const options = { parsers: [{ accept: [".qk"], parse }], renderer: () => render, ocr: async (page: Blob) => "page " + await page.text() };
  const file = new File(["original"], "pages.qk");
  const result = await readAiChatAttachments([file], 0, undefined, { options });
  const cached = structuredClone(result.accepted);
  expect(cached[0]!.renderPages).toBeUndefined();
  const retry = await readAiChatAttachments([file], 0, undefined, { options, cache: cached });
  expect(retry.accepted[0]!.parts?.map(part => part.text)).toEqual(["page 1", "original", "page 3", "page 4", "page 5", "page 6"]);
  expect(render.mock.calls.map(call => call[0])).toEqual([[1, 3, 4, 5], [6]]);
});

it("lets a host restrict file MIME types even when the OS supplied only a document extension", async () => {
  const options = { accept: ["application/pdf"], parsers: [{ accept: ["application/pdf"], parse: async () => [{ name: "page", text: "ok" }] }] };
  const result = await readAiChatAttachments([new File(["local"], "source.PDF")], 0, undefined, { options });
  expect(result.accepted[0]?.mediaType).toBe("application/pdf");
});

it("retains native text and page access if optional recognition fails", async () => {
  const parse = async () => [{ name: "1", text: "readable" }, { name: "2", text: "" }];
  const render = async () => [{ data: btoa("scan"), mimeType: "image/png" }];
  const options = { parsers: [{ accept: [".qk"], parse }], renderer: () => render, ocr: async () => { throw new Error("unavailable"); } };
  const result = await readAiChatAttachments([new File(["pages"], "source.qk")], 0, undefined, { options });
  expect(result.accepted[0]?.parts).toEqual(await parse());
  expect(result.accepted[0]?.renderPages).toBe(render);
});
