import { describe, expect, it } from "vitest";
import { EditorState, Schema, type Transaction } from "@quirekit/pm";
import { createSetWordDefaultTabStopCommand } from "./default-tab";

const schema = new Schema({
  nodes: { doc: { content: "paragraph+", attrs: { wordSettings: { default: null } } }, paragraph: { content: "text*" }, text: {} }
});

/** @param settings - Root Word settings. @param twips - Requested interval. @returns Resulting settings, or null when refused. */
function run(settings: unknown, twips: unknown): unknown {
  let state = EditorState.create({ doc: schema.node("doc", { wordSettings: settings }, [schema.node("paragraph")]) });
  const accepted = createSetWordDefaultTabStopCommand()({ twips })({
    tr: state.tr, state, dispatch: (tr: Transaction) => { state = state.apply(tr); }
  } as never);
  return accepted ? state.doc.attrs.wordSettings : null;
}

describe("Word default tab stop command", () => {
  it("writes the interval beside existing settings", () => {
    expect(run({ evenAndOddHeaders: true }, 420)).toEqual({ evenAndOddHeaders: true, defaultTabStop: 420 });
    expect(run(null, 420)).toEqual({ defaultTabStop: 420 });
  });

  it("refuses unchanged and invalid intervals", () => {
    expect(run({ defaultTabStop: 420 }, 420)).toBeNull();
    expect(run(null, 720)).toBeNull();
    for (const twips of [0, -1, 1.5, 40000, "420"]) expect(run(null, twips)).toBeNull();
  });

  it("refuses documents without Word settings", () => {
    const plain = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} } });
    const state = EditorState.create({ doc: plain.node("doc", null, [plain.node("paragraph")]) });
    expect(createSetWordDefaultTabStopCommand()({ twips: 420 })({ tr: state.tr, state } as never)).toBe(false);
  });
});
