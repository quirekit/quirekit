import { describe, expect, it } from "vitest";
import { aiChatAttachmentKind, aiChatAttachmentLimit, readAiChatAttachments } from "./read";

describe("readAiChatAttachments", () => {
  it("reads images as base64 and text files as text, inferring types from extensions", async () => {
    const png = new File([new Uint8Array([137, 80, 78, 71])], "shot.png", { type: "image/png" });
    const notes = new File(["# 标题\n正文"], "notes.md");
    const { accepted, rejected } = await readAiChatAttachments([png, notes]);
    expect(rejected).toEqual([]);
    expect(accepted[0]).toMatchObject({ name: "shot.png", kind: "image", mediaType: "image/png", data: btoa(String.fromCharCode(137, 80, 78, 71)) });
    expect(accepted[1]).toMatchObject({ name: "notes.md", kind: "text", mediaType: "text/markdown", data: "# 标题\n正文" });
  });

  it("refuses unreadable kinds, oversized files and files beyond the limit", async () => {
    const pdf = new File(["%PDF"], "report.pdf", { type: "application/pdf" });
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
    const extra = new File(["a"], "a.txt", { type: "text/plain" });
    const result = await readAiChatAttachments([pdf, big]);
    expect(result.accepted).toEqual([]);
    expect(result.rejected).toEqual([{ name: "report.pdf", reason: "unreadable" }, { name: "big.png", reason: "too-large" }]);
    expect((await readAiChatAttachments([extra], aiChatAttachmentLimit)).rejected).toEqual([{ name: "a.txt", reason: "too-many" }]);
  });

  it("retains long text locally so subsequent reads can reach its end", async () => {
    const { accepted } = await readAiChatAttachments([new File(["x".repeat(200_005)], "long.txt", { type: "text/plain" })]);
    expect(accepted[0]!.data).toHaveLength(200_005);
    expect(accepted[0]!.truncated).toBeUndefined();
  });

  it("classifies by type and extension", () => {
    expect(aiChatAttachmentKind({ name: "a.webp", type: "" })).toBe("image");
    expect(aiChatAttachmentKind({ name: "data.csv", type: "" })).toBe("text");
    expect(aiChatAttachmentKind({ name: "x.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe("document");
  });
});
