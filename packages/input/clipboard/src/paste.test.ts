import { createEditor, Extension, type QuireClipboardResourcePasteContext } from "@quirekit/core";
import { Fragment, Plugin, Slice, TextSelection, type Transaction } from "@quirekit/pm";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it, vi } from "vitest";
import { canvasInternalClipboardMime, pasteQuireClipboardData, pasteQuireClipboardSlice, serializeQuireClipboardSlice } from "./index";

const content = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "keep" }] }] };

/** Selection owner that refuses replacement without altering the document. */
class RejectPasteSelection extends TextSelection {
  /** @param tr - Uncommitted input transaction. @param _slice - Unsupported source. */
  override replace(tr: Transaction, _slice = Slice.empty): void {
    tr.setMeta("preventDispatch", true);
  }
}

describe("atomic clipboard rejection", () => {
  it("prepares external rich HTML with its metadata in the same domain transaction", () => {
    const prepare = vi.fn(({ slice, html }: QuireClipboardResourcePasteContext) => html ? { slice, apply: (tr: Transaction) => tr.setMeta("html-owner", true) } : null);
    const editor = createEditor({ extensions: [StarterKit], content, editorProps: { quireClipboardResourcePaste: prepare } });
    const event = { type: "paste", clipboardData: { getData: (mime: string) => mime === "text/html" ? "<ul><li>item</li></ul>" : "" } } as ClipboardEvent;
    const dispatch = vi.spyOn(editor, "dispatchTransaction");
    pasteQuireClipboardSlice(editor, editor.state.doc.slice(1, 5), event, editor.view,
      { html: "<ul><li>item</li></ul>" });
    expect(prepare).toHaveBeenCalledWith(expect.objectContaining({ html: "<ul><li>item</li></ul>", resources: [] }));
    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch.mock.calls[0]![0].getMeta("html-owner")).toBe(true);
    editor.destroy();
  });
  it("reports a filtered transaction without publishing success", () => {
    const result = vi.fn();
    const blocker = Extension.create({ name: "blocker", addProseMirrorPlugins: () => [new Plugin({ filterTransaction: tr => !tr.docChanged })] });
    const editor = createEditor({ extensions: [StarterKit, blocker], content, onClipboardPasteResult: result });
    const before = editor.state.pm;
    pasteQuireClipboardSlice(editor, editor.state.doc.slice(1, 5), { type: "paste" } as ClipboardEvent);
    expect(editor.state.pm).toBe(before);
    expect(result).toHaveBeenCalledOnce();
    expect(result).toHaveBeenCalledWith(expect.objectContaining({ status: "rejected", reason: "filtered" }));
    editor.destroy();
  });

  it("pastes the text of content a rule refuses as copied, and says so", () => {
    const result = vi.fn();
    const noBold = Extension.create({ name: "no-bold", addProseMirrorPlugins: () => [new Plugin({ filterTransaction: tr => {
      let bold = false;
      tr.doc.descendants(node => { if (node.marks.some(mark => mark.type.name === "bold")) bold = true; });
      return !bold;
    } })] });
    const editor = createEditor({ extensions: [StarterKit, noBold], content, onClipboardPasteResult: result });
    const quote = editor.state.schema.nodeFromJSON({ type: "blockquote", content: [{ type: "paragraph", content: [
      { type: "text", text: "甲", marks: [{ type: "bold" }] }, { type: "text", text: "乙" }] }] });
    editor.commands.setTextSelection(5);
    pasteQuireClipboardSlice(editor, new Slice(Fragment.from(quote), 0, 0), { type: "paste" } as ClipboardEvent);
    expect(editor.state.doc.textContent).toBe("keep甲乙");
    expect(result).toHaveBeenCalledWith(expect.objectContaining({ status: "applied", textOnly: true }));
    editor.commands.undo();
    expect(editor.state.doc.textContent).toBe("keep");
    editor.destroy();
  });

  it("prepares one domain transaction before resource application and emits its result", () => {
    const order: string[] = [];
    const editor = createEditor({ extensions: [StarterKit], content, editorProps: {
      quireClipboardResources: () => [{ namespace: "test", version: 1, key: "one", data: {} }],
      quireClipboardResourcePaste: ({ slice }) => ({ slice, apply: tr => { order.push("resource"); expect(tr.getMeta("domain")).toBe(true); } }),
      quireClipboardPaste: (tr, slice) => { order.push("domain"); tr.replaceSelection(slice).setMeta("domain", true); return true; }
    } });
    const slice = editor.state.doc.slice(1, 5);
    const payload = serializeQuireClipboardSlice({ editor, slice });
    const result = vi.fn();
    editor.on("clipboardPasteResult", result);
    const event = { type: "paste", clipboardData: { getData: (mime: string) => mime === canvasInternalClipboardMime ? payload.internal : "" } } as ClipboardEvent;
    const dispatch = vi.spyOn(editor, "dispatchTransaction");
    pasteQuireClipboardData(editor, event, { requireResourcePlacement: true });
    expect(order).toEqual(["domain", "resource"]);
    expect(dispatch).toHaveBeenCalledOnce();
    expect(result).toHaveBeenCalledWith(expect.objectContaining({ status: "applied", reason: null }));
    editor.destroy();
  });

  it("does not replace the selection without both resources and an explicit placement owner", () => {
    const apply = vi.fn();
    const handlePaste = vi.fn();
    const editor = createEditor({ extensions: [StarterKit], content, editorProps: {
      quireClipboardResources: () => [{ namespace: "test", version: 1, key: "one", data: {} }],
      quireClipboardResourcePaste: ({ slice, resources }) => resources.length ? { slice, apply } : null,
      handlePaste
    } });
    const slice = editor.state.doc.slice(1, 5);
    const payload = serializeQuireClipboardSlice({ editor, slice });
    const before = editor.state.pm;
    for (const data of [
      { mime: "text/plain", value: "unrelated text" },
      { mime: canvasInternalClipboardMime, value: payload.internal }
    ]) {
      pasteQuireClipboardData(editor, { type: "paste", clipboardData: {
        getData: (mime: string) => mime === data.mime ? data.value : ""
      } } as ClipboardEvent, { requireResourcePlacement: true });
    }
    expect(editor.state.pm).toBe(before);
    expect(apply).not.toHaveBeenCalled();
    expect(handlePaste).not.toHaveBeenCalled();
    editor.destroy();
  });

  it.each([false, true])("does not dispatch rejected paste or apply resource metadata (resources=%s)", resources => {
    const apply = vi.fn();
    const editor = createEditor({ extensions: [StarterKit], content, editorProps: {
      quireClipboardResources: () => [{ namespace: "test", version: 1, key: "one", data: {} }],
      quireClipboardResourcePaste: ({ slice }) => ({ slice, apply })
    } });
    const slice = editor.state.doc.slice(1, 5);
    const payload = serializeQuireClipboardSlice({ editor, slice });
    const before = editor.state.doc;
    editor.dispatchTransaction(editor.state.pm.tr.setSelection(new RejectPasteSelection(before.resolve(1), before.resolve(5))));
    const dispatch = vi.spyOn(editor, "dispatchTransaction");
    const result = vi.fn();
    editor.on("clipboardPasteResult", result);
    const event = { type: "paste", clipboardData: { getData: (mime: string) => resources && mime === canvasInternalClipboardMime ? payload.internal : "" } } as ClipboardEvent;
    expect(pasteQuireClipboardSlice(editor, slice, event)).toBe(true);
    expect(editor.state.doc).toBe(before);
    expect(dispatch).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();
    expect(result).toHaveBeenCalledWith(expect.objectContaining({ status: "rejected", reason: "prevent-dispatch" }));
    editor.destroy();
  });

  it("rejects readonly input before resource preparation or custom paste handlers", () => {
    const handler = vi.fn();
    const editor = createEditor({ extensions: [StarterKit], content, editable: false,
      editorProps: { handlePaste: handler } });
    const dispatch = vi.spyOn(editor, "dispatchTransaction");
    expect(pasteQuireClipboardSlice(editor, editor.state.doc.slice(1, 5), { type: "paste" } as ClipboardEvent)).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
    editor.destroy();
  });
});
