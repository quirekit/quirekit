// @vitest-environment happy-dom
import { pasteQuireClipboardSlice, readQuireClipboardSlice, serializeQuireClipboardSlice } from "@quirekit/clipboard";
import { createEditor, Extension, Node, type QuireEditor, type QuireJSONContent } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it, vi } from "vitest";
import { checkWordResources, readWordResourceTable, WordResources, type WordResource } from ".";

let count = 0;
/** @param name - Prefix. @returns A new identity. */
const fresh = (name: string) => (): string => `${name}-${count += 1}`;

/** @param name - Node name. @param attributes - Its attributes. @param resources - What it declares. @returns An inline leaf that names resources. */
function reference(name: string, attributes: readonly string[], resources: readonly WordResource[]) {
  return Node.create({ name, group: "inline", inline: true, atom: true,
    addExtensions: () => [WordResources],
    addAttributes: () => Object.fromEntries(attributes.map(key => [key, { default: null }])),
    addWordResources: () => resources,
    renderHTML: () => ["span", { "data-reference": name }], parseHTML: () => [{ tag: `span[data-reference=${name}]` }] });
}

/** Registry read as an empty list when the attribute is not set. @param field - Field of the records. @returns Reader. */
const read = (field: string, none: object = []) => (value: unknown): object => (value ?? { [field]: none }) as object;

const box = reference("box", ["story", "id"], [
  { name: "box", kept: { stories: ["box"] }, usedBy: [{ nodes: ["box"], at: ["story"], single: true }], copies: "each", missing: "node", required: true, removed: true },
  { name: "own", usedBy: [{ nodes: ["box"], at: ["id"], single: true }], copies: "each", fresh: attrs => attrs.id === "fixed" ? null : fresh("own")() }
]);
const note = reference("note", ["note"], [{
  name: "note", kept: { attribute: "notes", field: "notes", key: "id", read: read("notes") }, usedBy: [{ nodes: ["note"], at: ["note"], single: true }],
  holds: [{ at: ["story"], stories: ["note"] }], copies: "each", missing: "node", required: true, removed: true, fresh: fresh("note")
}]);
const listed = reference("listed", ["list"], [
  { name: "list", kept: { attribute: "lists", field: "lists", read: read("lists", {}) }, usedBy: [{ nodes: ["listed"], at: ["list"] }],
    holds: [{ at: ["style"], resource: "style" }], copies: "shared", required: true, fresh: fresh("list") },
  { name: "style", kept: { attribute: "lists", field: "styles", read: read("lists", {}) }, usedBy: [], copies: "named", fresh: fresh("style") }
]);

/** Stories and the document attributes the references read. */
const Host = Extension.create({
  name: "host",
  addExtensions: () => [
    Node.create({ name: "wordStoryStore", content: "wordStory+", renderHTML: () => ["div", 0] }),
    Node.create({ name: "wordStory", content: "block+", renderHTML: () => ["div", 0],
      addAttributes: () => ({ id: { default: null }, kind: { default: null }, preservation: { default: null } }) })
  ],
  addGlobalAttributes: () => [{ types: ["doc"], attributes: { notes: { default: null, rendered: false }, lists: { default: null, rendered: false } } }]
});

/** @param content - Inline content or text. @returns A paragraph. */
const paragraph = (...content: readonly (QuireJSONContent | string)[]): QuireJSONContent =>
  ({ type: "paragraph", content: content.map(entry => typeof entry === "string" ? { type: "text", text: entry } : entry) });
/** @param id - Story. @param kind - Kind. @param content - Paragraphs. @returns A story. */
const story = (id: string, kind: string, ...content: readonly QuireJSONContent[]): QuireJSONContent => ({ type: "wordStory", attrs: { id, kind }, content: [...content] });

/** @param attrs - Document attributes. @param content - Body. @param stories - Stories. @returns An editor. */
function open(content: readonly QuireJSONContent[], stories: readonly QuireJSONContent[] = [], attrs: object = {}): QuireEditor {
  return createEditor({ extensions: [StarterKit, Host, box, note, listed].map(entry => entry === StarterKit ? StarterKit.configure({ document: false, trailingNode: false }) : entry)
    .concat(Node.create({ name: "doc", topNode: true, content: "block+ wordStoryStore?" }) as never),
  content: { type: "doc", attrs, content: [...content, ...stories.length > 0 ? [{ type: "wordStoryStore", content: [...stories] }] : []] } as never });
}

/** @param source - Copies its first paragraph. @param target - Pastes at the start of its body. @param drop - Leaves out what came with it. */
function paste(source: QuireEditor, target: QuireEditor, drop = false): void {
  const copied = serializeQuireClipboardSlice({ editor: source, slice: source.state.doc.slice(0, source.state.doc.firstChild!.nodeSize) });
  const internal = drop ? JSON.stringify({ ...JSON.parse(copied.internal) as object, resources: [] }) : copied.internal;
  const clipboardData = { getData: (type: string) => type === "application/x-quirekit-slice+json" ? internal : "" } as DataTransfer;
  target.commands.setTextSelection(1);
  pasteQuireClipboardSlice(target, readQuireClipboardSlice({ editor: target, clipboardData })!, { type: "paste", clipboardData } as ClipboardEvent);
}

/** @param editor - Editor. @param type - Node name. @returns Its nodes. */
function nodes(editor: QuireEditor, type: string): PMNode[] {
  const found: PMNode[] = [];
  editor.state.doc.descendants(node => { if (node.type.name === type) found.push(node); });
  return found;
}
/** @param editor - Editor. @returns What is wrong in it. */
const problems = (editor: QuireEditor) => checkWordResources(editor.state.doc, readWordResourceTable(editor.extensionManager.extensions));

/** A box whose text has a note, whose text has a box and a list. @returns An editor. */
const nested = (): QuireEditor => open([paragraph("a", { type: "box", attrs: { story: "1", id: "x" } })], [
  story("1", "box", paragraph("one", { type: "note", attrs: { note: "n" } })),
  story("2", "note", paragraph("two", { type: "box", attrs: { story: "3", id: "y" } }, { type: "listed", attrs: { list: "l" } })),
  story("3", "box", paragraph("three"))
], { notes: { notes: [{ id: "n", story: "2" }] }, lists: { lists: { l: { id: "l", style: "s" } }, styles: { s: { id: "s", look: "red" } } } });

describe("resources a node only names", () => {
  it("come along to the bottom and leave in one undo", () => {
    const target = open([paragraph("b")]);
    paste(nested(), target);
    expect(problems(target)).toEqual([]);
    expect(nodes(target, "wordStory").map(node => node.textContent).sort()).toEqual(["one", "three", "two"]);
    const style = target.state.doc.attrs.lists.styles.s;
    expect(style).toEqual({ id: "s", look: "red" });
    expect(Object.values(target.state.doc.attrs.lists.lists)).toEqual([expect.objectContaining({ style: "s" })]);
    target.commands.undo();
    expect(target.state.doc.childCount).toBe(1);
    expect(target.state.doc.attrs.notes).toBeNull();
  });

  it("are new each time, or the document's own when they are the same", () => {
    const editor = nested();
    paste(editor, editor);
    paste(editor, editor);
    expect(problems(editor)).toEqual([]);
    expect(new Set(nodes(editor, "wordStory").map(node => node.attrs.id)).size).toBe(9);
    expect(new Set(nodes(editor, "listed").map(node => node.attrs.list))).toEqual(new Set(["l"]));
  });

  it("take a new name when the document has something else under it", () => {
    const target = open([paragraph("b")], [], { lists: { lists: {}, styles: { s: { id: "s", look: "blue" } } } });
    paste(nested(), target);
    expect(target.state.doc.attrs.lists.styles.s.look).toBe("blue");
    const list = target.state.doc.attrs.lists.lists[nodes(target, "listed")[0]!.attrs.list as string];
    expect(target.state.doc.attrs.lists.styles[list.style]).toEqual({ id: list.style, look: "red" });
  });

  it("are reported when they did not come", () => {
    const target = open([paragraph("b")]), result = vi.fn();
    target.on("clipboardPasteResult", result);
    paste(nested(), target, true);
    expect(nodes(target, "box")).toEqual([]);
    expect(target.state.doc.textContent).toBe("ab");
    expect(result).toHaveBeenCalledWith(expect.objectContaining({ status: "applied", omitted: 1 }));
  });

  it("keep an identity that belongs to something else", () => {
    const target = open([paragraph("b")]);
    paste(open([paragraph("a", { type: "box", attrs: { id: "fixed" } })]), target);
    expect(nodes(target, "box")[0]!.attrs.id).toBe("fixed");
    paste(open([paragraph("a", { type: "box", attrs: { id: "fixed" } })]), target);
    expect(nodes(target, "box")).toHaveLength(1);
  });

  it("go with their last use in the same undo step, and what they held goes too", () => {
    const editor = nested(), before = editor.state.doc;
    editor.commands.deleteRange({ from: 2, to: 3 });
    expect(editor.state.doc.toJSON()).toMatchObject({ attrs: { notes: { notes: [] } }, content: [paragraph("a")] });
    expect(nodes(editor, "wordStoryStore")).toEqual([]);
    editor.commands.undo();
    expect(editor.state.doc.eq(before)).toBe(true);
  });

  it("stay while something else names them, when others made the change, and when nothing named them before", () => {
    const editor = open([paragraph("a", { type: "note", attrs: { note: "n" } }), paragraph("b", { type: "note", attrs: { note: "n" } })],
      [story("2", "note", paragraph("two")), story("4", "note", paragraph("four"))], { notes: { notes: [{ id: "n", story: "2" }, { id: "o", story: "4" }] } });
    editor.commands.deleteRange({ from: 2, to: 3 });
    expect(editor.state.doc.attrs.notes.notes).toHaveLength(2);
    editor.view.dispatch(editor.state.pm.tr.delete(5, 6).setMeta("addToHistory", false));
    expect(editor.state.doc.attrs.notes.notes).toHaveLength(2);
    expect(nodes(editor, "note")).toEqual([]);
  });
});
