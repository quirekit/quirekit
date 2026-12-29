// @vitest-environment happy-dom
import { pasteQuireClipboardSlice, readQuireClipboardSlice, serializeQuireClipboardSlice } from "@quirekit/clipboard";
import { createEditor, type QuireJSONContent } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { WordNumbering } from "../extension";
import { createWordNumberingInstance, getDefaultWordAbstractNumId, resolveWordNumberingRegistry } from "../model";
import type { WordNumberingRegistry } from "../types";

/** @param text - Paragraph text. @param numId - Instance. @returns Paragraph JSON. */
function item(text: string, numId?: string): QuireJSONContent {
  return { type: "paragraph", ...(numId ? { attrs: { wordNumbering: { numId, level: 0, startOverride: null, task: null } } } : {}),
    content: [{ type: "text", text }] };
}

/** @param content - Paragraphs. @param registry - Numbering registry. @returns Flat Classic numbering host. */
function host(content: QuireJSONContent[], registry: unknown) {
  return createEditor({ extensions: [StarterKit.configure({ bulletList: false, orderedList: false, listItem: false, listKeymap: false }), WordNumbering],
    content: { type: "doc", attrs: { wordNumberingRegistry: registry }, content } });
}

/** @param source - Copy source. @param target - Paste target, pasting at its end. */
function copyAll(source: ReturnType<typeof host>, target: ReturnType<typeof host>): void {
  const copied = serializeQuireClipboardSlice({ editor: source, slice: source.state.doc.slice(0, source.state.doc.content.size) });
  const clipboardData = { getData: (type: string) => type === "application/x-quirekit-slice+json" ? copied.internal : "" } as DataTransfer;
  target.commands.setTextSelection(target.state.doc.content.size - 1);
  pasteQuireClipboardSlice(target, readQuireClipboardSlice({ editor: target, clipboardData })!, { type: "paste", clipboardData } as ClipboardEvent);
}

/** @param editor - Host. @returns Registry of the document. */
function registryOf(editor: ReturnType<typeof host>): WordNumberingRegistry {
  return resolveWordNumberingRegistry(editor.state.doc.attrs.wordNumberingRegistry);
}

/** @param kind - List family. @returns Registry with one list instance whose id is "1", as an imported document has. */
function imported(kind: "ordered" | "bullet"): WordNumberingRegistry {
  const base = resolveWordNumberingRegistry(null);
  const abstractNumId = getDefaultWordAbstractNumId(kind);
  return { ...base, nums: { ...base.nums, "1": { id: "1", abstractNumId } } };
}

describe("list definitions carried by a copy", () => {
  it("installs a clashing list under a new id so it keeps its own definition", () => {
    const source = host([item("编号项", "1")], imported("ordered"));
    const target = host([item("项目符号", "1")], imported("bullet"));
    copyAll(source, target);
    const pasted = target.state.doc.lastChild!;
    expect(pasted.textContent).toBe("编号项");
    const numId = pasted.attrs.wordNumbering.numId as string;
    expect(numId).not.toBe("1");
    expect(registryOf(target).nums[numId]?.abstractNumId).toBe(getDefaultWordAbstractNumId("ordered"));
    expect(target.state.doc.firstChild!.attrs.wordNumbering.numId).toBe("1");
    expect(target.commands.undo()).toBe(true);
    expect(registryOf(target).nums[numId]).toBeUndefined();
  });

  it("changes nothing when the receiving document already holds the same lists", () => {
    const created = createWordNumberingInstance(resolveWordNumberingRegistry(null), getDefaultWordAbstractNumId("ordered"));
    const source = host([item("A", created.numId)], created.registry);
    const target = host([item("B", created.numId)], created.registry);
    copyAll(source, target);
    expect(target.state.doc.lastChild!.attrs.wordNumbering.numId).toBe(created.numId);
    expect(registryOf(target)).toEqual(created.registry);
  });
});
