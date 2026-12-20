import { describeCommand } from "@quirekit/extension-authoring";
import { expect, it, vi } from "vitest";
import type { QuireDocumentEvent, QuireDocumentPreview } from "../../document-sdk/types";
import { createQuireAiPageReadingSession } from "../session";
import type { QuireAiPageTextCommand } from "./types";

/** @param original Initial text of the captured page. @param offerInsertion Whether an insertion command is registered.
 * @param picturePage - Optional native page snapshot provider.
 * @returns One editable fixed-page source with a controllable asynchronous commit.
 */
function fixture(original = "Keep the exact source.", offerInsertion = false, picturePage?: (page: number, signal: AbortSignal) => Promise<Uint8Array>) {
  let revision = "1", writable = true;
  let finish: (() => void) | undefined;
  let after = original;
  const read = vi.fn(async (page: number) => page === 4 ? after : "An unrelated page.");
  /** @param insert Whether the command retains the anchored source. @returns A controllable command preparation. */
  function prepare(insert: boolean) {
    return vi.fn<QuireAiPageTextCommand>(async ({ quote, replacement }) => {
      const candidate = insert ? quote + replacement : replacement;
      return { before: quote, after: candidate,
        async apply(signal: AbortSignal) {
          await new Promise<void>(resolve => { finish = resolve; });
          signal.throwIfAborted();
          after = candidate;
          return revision = "2";
        }
      };
    });
  }
  const replace = prepare(false), insert = prepare(true);
  const commands = [describeCommand(replace, { name: "replace_text" }),
    ...(offerInsertion ? [describeCommand(insert, { name: "insert_text_after" })] : [])];
  const { document } = createQuireAiPageReadingSession({
    canEdit: () => writable,
    capture() {
      const original = revision;
      return { source: null, revision: original, editing: { pages: 2050, page: 4, readPage: read, picturePage,
        current: () => original === revision,
        ...(writable && { commands }) } };
    }
  });
  const events: QuireDocumentEvent[] = [];
  document.subscribe(event => { events.push(event); });
  /** @returns The next change the runtime presents for review. */
  function preview(): Promise<QuireDocumentPreview> {
    return new Promise(resolve => {
      const off = document.subscribe(event => {
        if (event.type !== "preview") return;
        off();
        resolve(event.preview);
      });
    });
  }
  return { document, events, read, replace, insert, preview, ready: () => finish !== undefined,
    finish: () => finish?.(), change: () => { revision = "external"; },
    protect: () => { writable = false; } };
}

const edit = { op: "replace_text", page: 5, find: "exact source", replace: "updated text" };

it("renders only the requested fixed page and rejects unavailable or changed pages", async () => {
  const render = vi.fn(async (index: number) => Uint8Array.of(index));
  const { document, read, change } = fixture(undefined, false, render);
  const requestId = document.captureRequest().id;
  const call = { toolName: "page_look", input: { page: 5 }, operationId: "show", requestId };
  expect((await document.invoke(call)).images).toEqual([{ data: "BA==", mimeType: "image/png" }]);
  expect(read).not.toHaveBeenCalled();
  await expect(document.invoke({ ...call, input: { page: 2051 }, operationId: "outside" })).rejects.toMatchObject({ code: "invalid-input" });
  change();
  await expect(document.invoke({ ...call, operationId: "changed" })).rejects.toMatchObject({ code: "stale-target" });
  expect(render).toHaveBeenCalledTimes(1);
  document.destroy();
});

it("advertises only registered commands and reviews a native insertion without removing its source", async () => {
  const onlyReplace = fixture();
  const { id } = onlyReplace.document.captureRequest();
  const descriptor = onlyReplace.document.tools(id).find(tool => tool.name === "document_edit");
  expect(descriptor?.description).toContain("replace_text");
  expect(descriptor?.description).not.toContain("insert_text_after");
  onlyReplace.document.destroy();

  const f = fixture("First exact source. Second exact source.", true);
  const { id: requestId } = f.document.captureRequest();
  const help = await f.document.invoke({ requestId, operationId: "help", toolName: "document_help", input: { names: ["insert_text_after"] } });
  expect(help.summary).toContain("Text to insert");
  await f.document.invoke({ requestId, operationId: "read", toolName: "document_read", input: { page: 5 } });
  const insertion = { op: "insert_text_after", page: 5, find: "exact source", occurrence: 2, text: " with an example" };
  const invocation = { requestId, toolName: "document_edit" };
  await expect(f.document.invoke({ ...invocation, operationId: "invalid", input: { operations: [{ ...insertion, replace: "extra field" }] } }))
    .rejects.toMatchObject({ code: "invalid-input" });
  const preview = f.preview();
  const pending = f.document.invoke({ ...invocation, operationId: "insert", input: { operations: [insertion] } });
  const proposal = await preview;
  expect(proposal.changes?.[0]).toMatchObject({ section: "Page 5, occurrence 2", text: [
    { kind: "same", text: "exact source" }, { kind: "inserted", text: " with an example" }
  ] });
  expect(f.insert).toHaveBeenCalledOnce();
  expect(f.replace).not.toHaveBeenCalled();
  expect(f.document.decidePreview(proposal.id, "approved")).toBe(true);
  await vi.waitFor(() => expect(f.ready()).toBe(true));
  f.finish();
  await expect(pending).resolves.toMatchObject({ value: { applied: true, page: 5, documentRevision: "2" } });
  expect(f.document.getOperation("insert")?.receipts).toHaveLength(1);
  f.document.destroy();
});

it("reports fixed text geometry before presenting an insertion review", async () => {
  const f = fixture("Keep the exact source.", true);
  f.insert.mockResolvedValueOnce("fixed-line");
  const { id: requestId } = f.document.captureRequest();
  await f.document.invoke({ requestId, operationId: "read", toolName: "document_read", input: { page: 5 } });
  await expect(f.document.invoke({ requestId, operationId: "insert", toolName: "document_edit", input: {
    operations: [{ op: "insert_text_after", page: 5, find: "exact source", text: " with an example" }]
  } })).rejects.toMatchObject({ code: "fixed-layout-target" });
  expect(f.events.some(event => event.type === "preview" || event.type === "receipt")).toBe(false);
  f.document.destroy();
});

it("distinguishes a found quotation with an unverified write from an unresolved target", async () => {
  const f = fixture();
  f.replace.mockResolvedValueOnce("unverified-edit");
  const { id: requestId } = f.document.captureRequest();
  await f.document.invoke({ requestId, operationId: "read", toolName: "document_read", input: { page: 5 } });
  await expect(f.document.invoke({ requestId, operationId: "replace", toolName: "document_edit", input: { operations: [edit] } }))
    .rejects.toMatchObject({ code: "command-rejected", message: expect.stringContaining("found the original quotation") });
  expect(f.events.some(event => event.type === "preview" || event.type === "receipt")).toBe(false);
  f.document.destroy();
});

it("reads only the requested page and waits for the admitted native commit before issuing a receipt", async () => {
  const f = fixture();
  const { id: requestId } = f.document.captureRequest();
  expect(f.read).not.toHaveBeenCalled();
  expect(f.document.tools(requestId).map(tool => tool.name)).toEqual(["document_read", "document_help", "document_edit"]);
  await expect(f.document.invoke({ requestId, operationId: "unread", toolName: "document_edit", input: { operations: [edit] } }))
    .rejects.toMatchObject({ code: "unknown-target" });
  const help = await f.document.invoke({ requestId, operationId: "help", toolName: "document_help", input: { names: ["replace_text"] } });
  expect(help.summary).toContain("Replace one exact occurrence in the native page text");
  await expect(f.document.invoke({ requestId, operationId: "read", toolName: "document_read", input: {} }))
    .resolves.toMatchObject({ value: { page: 5, text: "Keep the exact source." } });
  expect(f.read).toHaveBeenCalledTimes(1);
  const preview = f.preview();
  const invocation = f.document.invoke({ requestId, operationId: "edit", toolName: "document_edit", input: { operations: [edit] } });
  const proposal = await preview;
  expect(proposal.candidateText).toBe("updated text");
  expect(f.document.decidePreview(proposal.id, "approved")).toBe(true);
  await vi.waitFor(() => expect(f.ready()).toBe(true));
  expect(f.events.some(event => event.type === "preview-settled" || event.type === "receipt")).toBe(false);
  f.finish();
  await expect(invocation).resolves.toMatchObject({ value: { applied: true, documentRevision: "2" } });
  expect(f.document.getOperation("edit")?.receipts).toHaveLength(1);
  f.document.destroy();
});

it("requires evidence of the targeted repeated occurrence and cancels before publishing a receipt", async () => {
  const f = fixture("Keep the exact source." + " ".repeat(8_000) + "Keep the exact source.");
  const { id: requestId } = f.document.captureRequest();
  const input = { operations: [{ ...edit, occurrence: 2 }] };
  const toolName = "document_edit";
  await f.document.invoke({ requestId, operationId: "first", toolName: "document_read", input: { page: 5 } });
  await expect(f.document.invoke({ requestId, operationId: "unread", toolName, input }))
    .rejects.toMatchObject({ code: "unknown-target" });
  expect(f.replace).not.toHaveBeenCalled();
  await f.document.invoke({ requestId, operationId: "next", toolName: "document_read", input: { page: 5, offset: 8_000 } });
  const abort = new AbortController();
  const preview = f.preview();
  const invocation = f.document.invoke({ requestId, operationId: "edit", toolName, input }, { signal: abort.signal });
  const proposal = await preview;
  expect(proposal.changes?.[0]?.section).toBe("Page 5, occurrence 2");
  expect(f.document.decidePreview(proposal.id, "approved")).toBe(true);
  await vi.waitFor(() => expect(f.ready()).toBe(true));
  abort.abort();
  f.finish();
  await expect(invocation).rejects.toMatchObject({ code: "cancelled" });
  expect(f.events.some(event => event.type === "receipt")).toBe(false);
  f.document.destroy();
});

it("declines a stale approval and continues to offer read access to protected files", async () => {
  const f = fixture();
  const { id: requestId } = f.document.captureRequest();
  await f.document.invoke({ requestId, operationId: "read", toolName: "document_read", input: { page: 5 } });
  const preview = f.preview();
  const invocation = f.document.invoke({ requestId, operationId: "edit", toolName: "document_edit", input: { operations: [edit] } });
  const proposal = await preview;
  f.change();
  expect(f.document.decidePreview(proposal.id, "approved")).toBe(true);
  await expect(invocation).rejects.toMatchObject({ code: "stale-preview" });
  expect(f.document.getOperation("edit")?.committed).toBe(false);
  f.protect();
  const { id } = f.document.captureRequest();
  expect(f.document.tools(id).map(tool => tool.name)).toEqual(["document_read", "document_help"]);
  f.document.destroy();
});
