import { describe, expect, it } from "vitest";
import { EditorState, Schema } from "@quirekit/pm";
import { isReplacedByQuireDocumentTransfer, readQuireDocumentTransfer, setQuireDocumentTransfer } from "./transfer";

describe("document transfers", () => {
  it("marks a transaction and tells what lies inside what it replaces", () => {
    const schema = new Schema({ nodes: { doc: { content: "text*" }, text: {} } });
    const tr = EditorState.create({ schema }).tr;
    expect(readQuireDocumentTransfer(tr)).toBeUndefined();
    const transfer = { replaced: [{ from: 10, to: 20 }] };
    expect(readQuireDocumentTransfer(setQuireDocumentTransfer(tr, transfer))).toBe(transfer);
    expect(isReplacedByQuireDocumentTransfer(transfer, 11, 19)).toBe(true);
    expect(isReplacedByQuireDocumentTransfer(transfer, 10, 20)).toBe(false);
    expect(isReplacedByQuireDocumentTransfer(transfer, 5, 25)).toBe(false);
    expect(isReplacedByQuireDocumentTransfer(undefined, 11, 19)).toBe(false);
  });
});
