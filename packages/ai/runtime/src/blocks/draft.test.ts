import { describe, expect, it, vi } from "vitest";
import { createQuireAiBlockDocumentSdk } from "./sdk";
import type { QuireAiBlockDraft, QuireAiTextBlock } from "./types";
import type { QuireDocumentPreview } from "../document-sdk/types";

const insert = { op: "insert", block: "b1", title: "盘点通知", recipient: "各部门：",
  paragraphs: ["周五盘点。", "请按时参加。"], issuer: "综合办公室", date: "2027年1月4日" };
const text = "盘点通知\n各部门：\n周五盘点。\n请按时参加。\n综合办公室\n2027年1月4日";

/** @param direct - Explicit direct write mode.
 * @returns A revisioned blank document and a controlled write boundary. */
function blank(direct = false) {
  let revision = 0;
  let editable = true;
  let readable = true;
  let blocks: readonly QuireAiTextBlock[] = [{ key: "first", text: "", writable: true, draftable: true }];
  const write = vi.fn((draft: QuireAiBlockDraft) => {
    revision++;
    blocks = draft.paragraphs.map((line, index) => ({ ...line, key: String(index), writable: true }));
    return true;
  });
  const sdk = createQuireAiBlockDocumentSdk({ identity: {}, blocks: () => blocks, revision: () => String(revision),
    isOpen: () => true, isEditable: () => editable, captureSelection: () => null, replace: () => false, insertDraft: write
  }, { documentId: "blank", authorizeRead: () => readable, authorizeWrite: () => direct ? "direct" : "approve" });
  const requestId = sdk.captureRequest().id;
  /** @returns Next detached candidate. */
  const preview = () => new Promise<QuireDocumentPreview>(resolve => {
    const stop = sdk.subscribe(event => {
      if (event.type === "preview") { stop(); resolve(event.preview); }
    });
  });
  return {
    sdk, write, preview,
    read: () => sdk.invoke({ requestId, toolName: "document_read", operationId: "read", input: {} }),
    edit: (operation = insert) => sdk.invoke({ requestId, toolName: "document_edit", operationId: "write", input: { operations: [operation] } }),
    restrict: () => { editable = false; }, denyRead: () => { readable = false; }, touch: () => { revision++; },
    change: (next: readonly QuireAiTextBlock[]) => { blocks = next; }
  };
}

describe("draft in a verified blank body", () => {
  it("reviews all paragraphs before one typed insertion and reuses the write receipt", async () => {
    const f = blank();
    expect((await f.read()).summary).toContain("insert");
    const shown = f.preview();
    const result = f.edit();
    const candidate = await shown;
    expect(candidate.candidateText).toBe(text);
    expect(f.write).not.toHaveBeenCalled();
    f.sdk.decidePreview(candidate.id, "approved");
    expect((await result).value).toMatchObject({ applied: true });
    await f.edit();
    expect(f.write).toHaveBeenCalledTimes(1);
    expect(f.write.mock.calls[0]![0]).toMatchObject({ key: "first", revision: "0",
      paragraphs: text.split("\n").map((value, i) => ({ text: value, role: ["title", "recipient", "body", "body", "issuer", "date"][i] })) });
    expect(f.sdk.getOperation("write")?.receipts).toHaveLength(1);
    f.sdk.destroy();
  });

  it.each(["decline", "touch", "restrict", "denyRead"] as const)("preserves the original on %s during approval", async reason => {
    const f = blank();
    await f.read();
    const shown = f.preview();
    const result = f.edit();
    const candidate = await shown;
    if (reason !== "decline") f[reason]();
    f.sdk.decidePreview(candidate.id, reason === "decline" ? "rejected" : "approved");
    if (reason === "decline") expect((await result).value).toMatchObject({ applied: false });
    else await expect(result).rejects.toMatchObject({ code: reason === "touch" ? "stale-preview" : "permission-denied" });
    expect(f.write).not.toHaveBeenCalled();
    f.sdk.destroy();
  });

  it("does not infer an unobserved, occupied, structural or changed blank target", async () => {
    const empty = { key: "first", text: "", writable: true, draftable: true };
    for (const next of [undefined, [{ ...empty, text: "已有正文" }], [{ ...empty, draftable: false }], [empty, { ...empty, key: "second" }]]) {
      const f = blank(true);
      if (next) { f.change(next); await f.read(); }
      await expect(f.edit()).rejects.toBeTruthy();
      expect(f.write).not.toHaveBeenCalled();
      f.sdk.destroy();
    }
    const f = blank(true);
    f.touch();
    await f.read();
    await expect(f.edit()).rejects.toMatchObject({ code: "stale-target" });
    expect(f.write).not.toHaveBeenCalled();
    f.sdk.destroy();
  });

  it("bounds the whole draft and prevents hidden or implicit paragraphs", async () => {
    for (const line of [" ", "甲\n乙", "a\u0000", "甲\u2028乙", "a".repeat(7999)]) {
      const f = blank(true);
      await f.read();
      await expect(f.edit({ ...insert, paragraphs: [line] })).rejects.toBeTruthy();
      expect(f.write).not.toHaveBeenCalled();
      f.sdk.destroy();
    }
  });
});
