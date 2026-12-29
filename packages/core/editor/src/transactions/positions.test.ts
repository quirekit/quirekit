import { EditorState, Schema } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { mapTransactionPositionsFromHere } from "./positions";

const schema = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} } });

describe("mapTransactionPositionsFromHere", () => {
  it("maps through the steps added after it, not the earlier ones", () => {
    const doc = schema.node("doc", null, [schema.node("paragraph", null, [schema.text("Alpha Beta")])]);
    const tr = EditorState.create({ doc }).tr.insertText("XXXX", 1);
    const beta = 11;
    expect(tr.doc.textBetween(beta, beta + 4)).toBe("Beta");
    const map = mapTransactionPositionsFromHere(tr);
    expect(map(beta)).toBe(beta);
    tr.delete(1, 3);
    expect(tr.doc.textBetween(map(beta), map(beta) + 4)).toBe("Beta");
  });
});
