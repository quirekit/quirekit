// @vitest-environment happy-dom
import { createEditor, Node } from "@quirekit/core";
import { pasteQuireClipboardHtml, pasteQuireClipboardText } from "@quirekit/clipboard";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { Fragment, Slice } from "@quirekit/pm";
import { WordNumbering } from "../extension";
import { resolveWordNumberingRegistry, resolveWordParagraphNumbering } from "../model";

/** @returns Flat Classic numbering consumer without generic list wrappers. */
function host() {
  return createEditor({ extensions: [StarterKit.configure({ bulletList: false, orderedList: false, listItem: false, listKeymap: false }), WordNumbering] });
}

describe("external HTML lists", () => {
  it("pastes bold text and independent bullet lists with registry in one undo step", () => {
    const editor = host(), before = editor.state.doc;
    expect(pasteQuireClipboardHtml(editor, "<p><strong>Rich</strong> text</p><ul><li>Alpha</li><li>Beta</li></ul>")).toBe(true);
    const paragraphs = editor.getJSON().content!;
    expect(paragraphs.map(node => node.content?.map(item => item.text ?? "").join(""))).toEqual(["Rich text", "Alpha", "Beta"]);
    expect(paragraphs[0]!.content![0]!.marks?.[0]?.type).toBe("bold");
    expect(paragraphs[1]!.attrs?.wordNumbering).toMatchObject({ level: 0, startOverride: null });
    expect(paragraphs[2]!.attrs?.wordNumbering).toEqual(paragraphs[1]!.attrs?.wordNumbering);
    const registry = resolveWordNumberingRegistry(editor.state.doc.attrs.wordNumberingRegistry);
    expect(Object.keys(registry.nums)).toHaveLength(1);
    expect(editor.commands.undo()).toBe(true); expect(editor.state.doc.eq(before)).toBe(true);
    editor.destroy();
  });

  it("retains mixed nesting, explicit zero starts, item restarts and continuation paragraphs", () => {
    const editor = host();
    pasteQuireClipboardHtml(editor, '<ol start="0"><li><p>Root</p><p>Continuation</p><ul><li>Child</li></ul></li><li value="5">Restart</li></ol>');
    const paragraphs = editor.getJSON().content!;
    expect(paragraphs.map(node => node.content?.map(item => item.text ?? "").join(""))).toEqual(["Root", "Continuation", "Child", "Restart"]);
    const refs = paragraphs.map(node => resolveWordParagraphNumbering(node.attrs?.wordNumbering));
    expect(refs[0]).toMatchObject({ level: 0, startOverride: 0 });
    expect(refs[1]).toBeNull();
    expect(refs[2]).toMatchObject({ level: 1 });
    expect(refs[3]).toMatchObject({ numId: refs[0]!.numId, startOverride: 5 });
    expect(refs[2]!.numId).not.toBe(refs[0]!.numId);
    editor.destroy();
  });

  it("keeps a table after a list whole instead of joining its last cell with the text after it", () => {
    const part = (name: string, content: string, tag: string, group = "") => Node.create({ name, group, content, isolating: true,
      parseHTML: () => [{ tag }], renderHTML: () => [tag, 0] });
    const editor = createEditor({ extensions: [StarterKit.configure({ bulletList: false, orderedList: false, listItem: false, listKeymap: false }),
      WordNumbering, part("table", "row+", "table", "block"), part("row", "cell+", "tr"), part("cell", "block+", "td")], content: "<p>before after</p>" });
    editor.commands.setTextSelection(8);
    pasteQuireClipboardHtml(editor, "<ul><li>item</li></ul><table><tr><td><p>cell</p></td></tr></table>");
    const blocks: string[] = [];
    editor.state.doc.forEach(node => blocks.push(`${node.type.name}:${node.textContent}`));
    expect(blocks).toEqual(["paragraph:before ", "paragraph:item", "table:cell", "paragraph:after"]);
    editor.destroy();
  });

  it("does not interpret an HTML clipboard representation during plain-text paste", () => {
    const editor = host();
    pasteQuireClipboardText(editor, "plain", { type: "paste",
      clipboardData: { getData: (mime: string) => mime === "text/html" ? "<ul><li>rich</li></ul>" : "" } } as unknown as ClipboardEvent);
    expect(editor.state.doc.textContent).toBe("plain");
    expect(editor.state.doc.firstChild!.attrs.wordNumbering).toBeNull();
    editor.destroy();
  });

  it("retains each HTML and slice transform once around list preparation", () => {
    let htmlCalls = 0, sliceCalls = 0;
    const editor = host();
    editor.setOptions({ editorProps: {
      transformPastedHTML: (html: string) => { htmlCalls++; return html.replace("Original", "Transformed"); },
      transformPasted: (slice: Slice) => {
        sliceCalls++;
        return new Slice(slice.content.append(Fragment.from(editor.state.schema.nodes.paragraph!.create(null,
          editor.state.schema.text("post")))), slice.openStart, 0);
      }
    } });
    pasteQuireClipboardHtml(editor, "<ul><li>Original</li></ul>");
    expect(editor.getJSON().content!.map(node => node.content?.map(item => item.text ?? "").join("")))
      .toEqual(["Transformed", "post"]);
    expect(editor.state.doc.firstChild!.attrs.wordNumbering).not.toBeNull();
    expect([htmlCalls, sliceCalls]).toEqual([1, 1]);
    editor.destroy();
  });

  it("keeps the first block wrapper of a list item on its numbered paragraph", () => {
    const editor = host();
    pasteQuireClipboardHtml(editor, "<ul><li><div>First</div></li><li><div><strong>Second</strong></div><p>Continuation</p></li></ul>");
    const paragraphs = editor.getJSON().content!;
    expect(paragraphs.map(node => node.content?.map(item => item.text ?? "").join(""))).toEqual(["First", "Second", "Continuation"]);
    expect(paragraphs[0]!.attrs?.wordNumbering).not.toBeNull();
    expect(paragraphs[1]!.attrs?.wordNumbering).not.toBeNull();
    expect(paragraphs[2]!.attrs?.wordNumbering).toBeNull();
    expect(paragraphs[1]!.content![0]!.marks?.[0]?.type).toBe("bold");
    editor.destroy();
  });
});
