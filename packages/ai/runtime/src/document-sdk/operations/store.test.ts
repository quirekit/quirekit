import { expect, it } from "vitest";
import type { QuireAiToolWriteReceipt } from "../../tool-host";
import type { QuireDocumentEvent } from "../types";
import { createDocumentOperations } from "./store";

/** @param id - Tool call. @returns One direct-write receipt. */
function receipt(id: string): QuireAiToolWriteReceipt {
  return { toolCallId: id, capabilityId: "quire.ai.document-edit", mode: "direct",
    target: { kind: "document-blocks", id: "doc" }, sourceDocumentRevision: "r1", documentRevision: "r2" };
}

it("attaches receipts written while a streamed call's arguments were still arriving", async () => {
  const events: QuireDocumentEvent[] = [];
  const operations = createDocumentOperations("doc", event => events.push(event));
  operations.receipt(receipt("call-1"));
  const result = operations.start("call-1", "document_edit", "{}", undefined, async () => ({ summary: "Applied.", value: { edit: { applied: 1 } } }));
  expect(operations.get("call-1")).toMatchObject({ committed: true, receipts: [{ toolCallId: "call-1" }] });
  await result;
  expect(operations.get("call-1")).toMatchObject({ status: "completed", committed: true });
  expect(operations.get("call-2")).toBeUndefined();
});
