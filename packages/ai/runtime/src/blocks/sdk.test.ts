import { describe, expect, it, vi } from "vitest";
import { createQuireAiBlockDocumentSdk } from "./sdk";
import type { QuireAiBlockSelection, QuireAiTextBlock } from "./types";
import type { QuireDocumentEvent, QuireDocumentPreview } from "../document-sdk/types";

/** @param picturePage - Optional visual reader.
 * @returns Revisioned editor fixture and a real document SDK on its native block port. */
function fixture(picturePage?: (page: number, signal: AbortSignal) => Promise<Uint8Array>) {
  let blocks: readonly QuireAiTextBlock[] = [
    { key: "native/heading", role: "title", page: 1, text: "季度报告", writable: true },
    { key: "native/paragraph", page: 2, text: "目标 早到，目标 准时。", writable: true }
  ];
  let version = 0;
  let editable = true;
  let selection: QuireAiBlockSelection | null = null;
  let denied = false;
  const readBlocks = vi.fn(() => blocks);
  const document = createQuireAiBlockDocumentSdk({ identity: {}, picturePage, revision: () => String(version),
    isOpen: () => true, isEditable: () => editable, blocks: readBlocks, captureSelection: () => selection,
    replace(edit) {
      if (edit.revision !== String(version)) return false;
      blocks = blocks.map(unit => unit.key === edit.key
        ? { ...unit, text: unit.text.slice(0, edit.from) + edit.text + unit.text.slice(edit.to) } : unit);
      version++;
      return true;
    }
  }, { documentId: "block-test", authorizeRead: () => !denied });
  /** @returns The unchanged native source as plain text. */
  const text = () => blocks.map(block => block.text).join("\n");
  /** @returns The next candidate, observed before any canonical commit. */
  function preview(): Promise<QuireDocumentPreview> {
    return new Promise(resolve => {
      const off = document.subscribe(event => {
        if (event.type !== "preview") return;
        off();
        resolve(event.preview);
      });
    });
  }
  return { document, readBlocks, text, preview, changeDocument: () => { version++; },
    setSelection: (current: QuireAiBlockSelection | null) => { selection = current; },
    stopEditing: () => { editable = false; }, denyReading: () => { denied = true; } };
}

describe("block document assistant", () => {
  it("limits page images to authorized reads and rechecks the revision on completion", async () => {
    const render = vi.fn(async (index: number, _signal: AbortSignal) => Uint8Array.of(index));
    const { document, changeDocument, denyReading, stopEditing } = fixture(render);
    stopEditing();
    const requestId = document.captureRequest().id;
    const request = { toolName: "page_look", input: { page: 2 }, operationId: "picture", requestId };
    expect(document.tools(requestId).find(tool => tool.name === "page_look")?.images).toBe(true);
    expect((await document.invoke(request)).images).toEqual([{ data: "AQ==", mimeType: "image/png" }]);
    render.mockImplementationOnce(async () => { changeDocument(); return Uint8Array.of(1); });
    await expect(document.invoke({ ...request, operationId: "changed" })).rejects.toMatchObject({ code: "stale-target" });
    denyReading();
    await expect(document.invoke({ ...request, operationId: "denied" })).rejects.toMatchObject({ code: "permission-denied" });
    expect(render).toHaveBeenCalledTimes(2);
    document.destroy();
  });

  it("indexes once per source, paginates literal reading, and captures the original range", async () => {
    const { document, readBlocks, setSelection } = fixture();
    const key = "native/paragraph";
    setSelection({ anchor: { key, offset: 5 }, head: { key, offset: 3 } });
    const { id: requestId } = document.captureRequest();
    setSelection(null);
    const first = await document.invoke({ toolName: "document_read", input: { limit: 1 }, operationId: "list-a", requestId });
    expect(first.value).toMatchObject({ blocks: [{ id: "b1", role: "title", page: 1 }], next: "b2" });
    const second = await document.invoke({ toolName: "document_read", input: { from: "b2", find: "准时" }, operationId: "list-b", requestId });
    expect(second.value).toMatchObject({ blocks: [{ id: "b2", page: 2, text: "准时。" }] });
    const page = await document.invoke({ toolName: "document_read", input: { page: 2 }, operationId: "page", requestId });
    expect(page.value).toMatchObject({ blocks: [{ id: "b2", page: 2, text: "目标 早到，目标 准时。" }] });
    const selection = await document.invoke({ toolName: "document_read", input: { selection: {} }, operationId: "selection", requestId });
    expect(selection.value).toEqual({ text: "早到" });
    expect(document.describeRequest(requestId)).toContain("早到");
    expect(readBlocks).toHaveBeenCalledTimes(1);
    document.destroy();
  });

  it("rejects ambiguous matches, shows a detached preview, and commits once after approval", async () => {
    const { document, preview, text, changeDocument } = fixture();
    const events: QuireDocumentEvent[] = [];
    document.subscribe(event => events.push(event));
    const first = document.captureRequest();
    await document.invoke({ toolName: "document_read", input: { block: "b2" }, operationId: "read", requestId: first.id });
    document.releaseRequest(first.id);
    const { id: requestId } = document.captureRequest();
    const operation = { op: "replace_text", block: "b2", find: "目标", replace: "计划" };
    await expect(document.invoke({ toolName: "document_edit", input: { operations: [operation] }, operationId: "ambiguous", requestId }))
      .rejects.toMatchObject({ code: "ambiguous-target" });
    const shown = preview();
    const call = { toolName: "document_edit", input: { operations: [{ ...operation, occurrence: 2 }] }, operationId: "write", requestId };
    const result = document.invoke(call);
    const candidate = await shown;
    expect(candidate.candidateText).toBe("目标 早到，计划 准时。");
    expect(text()).toBe("季度报告\n目标 早到，目标 准时。");
    expect(document.decidePreview(candidate.id, "approved")).toBe(true);
    expect((await result).value).toMatchObject({ applied: true });
    expect((await document.invoke(call)).value).toMatchObject({ applied: true });
    expect(document.getOperation("write")?.receipts).toHaveLength(1);
    expect(text()).toBe("季度报告\n目标 早到，计划 准时。");
    expect(events.filter(event => event.type === "receipt" || event.type === "preview-settled"))
      .toMatchObject([{ type: "receipt", operationId: "write" }, { type: "preview-settled", previewId: candidate.id, decision: "approved" }]);
    changeDocument();
    await expect(document.invoke({ ...call, operationId: "old-observation" })).rejects.toMatchObject({ code: "unknown-target" });
    document.destroy();
  });

  it("rejects stale targets and writes on read-only documents without dropping read access", async () => {
    const { document, preview, changeDocument, stopEditing, setSelection, text, denyReading } = fixture();
    const events: QuireDocumentEvent[] = [];
    document.subscribe(event => events.push(event));
    setSelection({ anchor: { key: "native/heading", offset: 0 }, head: { key: "native/heading", offset: 4 } });
    const { id: requestId } = document.captureRequest();
    const shown = preview();
    const call = { toolName: "document_edit", input: { operations: [{ op: "replace_selection", text: "我的报告" }] }, operationId: "write", requestId };
    const result = document.invoke(call);
    const candidate = await shown;
    changeDocument();
    expect(document.decidePreview(candidate.id, "approved")).toBe(true);
    await expect(result).rejects.toMatchObject({ code: "stale-preview", message: expect.stringContaining("was not applied") });
    expect(document.getOperation("write")).toMatchObject({ status: "failed", committed: false, receipts: [] });
    expect(events.filter(event => event.type === "receipt" || event.type === "preview-settled"))
      .toEqual([{ type: "preview-settled", previewId: candidate.id, decision: "cancelled" }]);
    expect(text()).toContain("季度报告");
    stopEditing();
    const current = document.captureRequest().id;
    expect(document.tools(current).map(tool => tool.name)).toEqual(["document_read"]);
    await expect(document.invoke({ ...call, operationId: "read-only", requestId: current })).rejects.toMatchObject({ code: "permission-denied" });
    denyReading();
    expect(document.describeRequest(current)).toBeUndefined();
    await expect(document.invoke({ toolName: "document_read", input: {}, operationId: "denied", requestId: current })).rejects.toMatchObject({ code: "permission-denied" });
    document.destroy();
  });

  it("discards a pending preview when the document binding closes", async () => {
    const { document, preview, setSelection, text } = fixture();
    setSelection({ anchor: { key: "native/heading", offset: 0 }, head: { key: "native/heading", offset: 4 } });
    const { id: requestId } = document.captureRequest();
    const shown = preview();
    const result = document.invoke({ toolName: "document_edit", operationId: "pending-write", requestId,
      input: { operations: [{ op: "replace_selection", text: "新报告" }] } });
    const { id } = await shown;
    const cancelled = expect(result).rejects.toMatchObject({ code: "cancelled" });
    document.destroy();
    await cancelled;
    expect(document.decidePreview(id, "approved")).toBe(false);
    expect(text()).toContain("季度报告");
  });
});
