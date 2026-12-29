import { Editor, Mark, Node, type QuireEditor } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import type {} from "@quirekit/ai-contract";
import { getQuireAi } from "../manager";
import { describeQuireAiChanges } from "./changes";
import { renderQuireAiDocumentView } from "./render";

const alignLabels: Readonly<Record<string, string>> = { start: "左对齐", center: "居中" };

const text = Node.create({ name: "text", group: "inline" });
const paragraph = Node.create({
  name: "paragraph", group: "block", content: "inline*", addAttributes: () => ({ align: { default: null } }),
  addAiCapabilities: () => [{
    kind: "format", name: "align", level: "paragraph", description: "Alignment.",
    read: target => target.level === "paragraph" ? target.node.attrs.align ?? undefined : undefined,
    present: { label: "对齐", value: value => alignLabels[String(value)] ?? String(value) }
  }]
});
const bold = Mark.create({
  name: "bold",
  addAiCapabilities: () => [{
    kind: "format", name: "bold", level: "character", description: "Bold.",
    read: target => target.level === "character" && target.marks.some(mark => mark.type.name === "bold") ? true : undefined,
    present: { label: "加粗" }
  }]
});
const body = Node.create({ name: "body", content: "block+", addAiCapabilities: () => [{ kind: "structure", node: "body", role: "body" }] });
const note = Node.create({ name: "note", content: "paragraph+", addAiCapabilities: () => [{ kind: "structure", node: "note", role: "story", label: () => "批注 1" }] });
const store = Node.create({ name: "store", content: "note*", addAiCapabilities: () => [{ kind: "structure", node: "store", role: "store" }] });
const doc = Node.create({
  name: "doc", topNode: true, content: "body store", addAttributes: () => ({ paper: { default: "A4" } }),
  addAiCapabilities: () => [{ kind: "document-setting", name: "page", read: node => [{ label: "页面", value: `${String(node.attrs.paper)} 纵向` }] }]
});

/** @returns Editor with three body paragraphs and an empty note store. */
function createEditor(): QuireEditor {
  return new Editor({ extensions: [doc, body, store, note, paragraph, text, bold], content: { type: "doc", content: [
    { type: "body", content: [
      { type: "paragraph", content: [{ type: "text", text: "第一段" }] },
      { type: "paragraph", attrs: { align: "center" }, content: [{ type: "text", text: "核心指标全部达成" }] },
      { type: "paragraph", content: [{ type: "text", text: "第三段" }] }
    ] },
    { type: "store" }
  ] } });
}

/**
 * @param editor - Editor holding the source document.
 * @param change - Builds the candidate from the source JSON.
 * @returns Changes from the source to the candidate.
 */
function compare(editor: QuireEditor, change: (json: { content: { content?: unknown[] }[] }) => void) {
  const json = structuredClone(editor.state.doc.toJSON()) as { content: { content?: unknown[] }[] };
  change(json);
  candidate = editor.state.doc.type.schema.nodeFromJSON(json);
  return describeQuireAiChanges(editor.state.doc, candidate, getQuireAi(editor).registry);
}

/** Candidate of the latest comparison. */
let candidate: PMNode;

/**
 * @param doc - Document.
 * @param range - Range in it.
 * @returns Text the range covers.
 */
function textOf(doc: PMNode, range: { from: number; to: number }): string {
  return doc.textBetween(range.from, range.to);
}

describe("change descriptions", () => {
  it("reports rewritten text as kept, removed and inserted pieces", () => {
    const editor = createEditor();
    const changes = compare(editor, json => {
      json.content[0]!.content![1] = { type: "paragraph", attrs: { align: "center" }, content: [{ type: "text", text: "核心指标基本达成" }] };
    });
    expect(changes).toMatchObject([{ kind: "edited", excerpt: "核心指标全部达成", formats: [], text: [
      { kind: "same", text: "核心指标" }, { kind: "removed", text: "全部" }, { kind: "inserted", text: "基本" }, { kind: "same", text: "达成" }
    ] }]);
    expect(textOf(editor.state.doc, changes[0]!.source!)).toBe("核心指标全部达成");
    expect(textOf(candidate, changes[0]!.candidate!)).toBe("核心指标基本达成");
  });

  it("names format changes with their people-facing labels and values", () => {
    const editor = createEditor();
    const changes = compare(editor, json => {
      json.content[0]!.content![1] = { type: "paragraph", attrs: { align: "start" }, content: [
        { type: "text", text: "核心指标", marks: [{ type: "bold" }] }, { type: "text", text: "全部达成" }
      ] };
    });
    expect(changes).toMatchObject([{ kind: "edited", excerpt: "核心指标全部达成", formats: [
      { label: "对齐", before: "居中", after: "左对齐", toggle: false },
      { label: "加粗", before: null, after: "true", toggle: true, text: "核心指标" }
    ] }]);
  });

  it("reports whole blocks added or removed, with the story they belong to", () => {
    const editor = createEditor();
    const changes = compare(editor, json => {
      json.content[0]!.content!.splice(2, 1);
      json.content[1]!.content = [{ type: "note", content: [{ type: "paragraph", content: [{ type: "text", text: "请补充来源。" }] }] }];
    });
    expect(changes).toMatchObject([
      { kind: "removed", excerpt: "第三段", formats: [] },
      { kind: "inserted", section: "批注 1", excerpt: "请补充来源。", formats: [] }
    ]);
    const [removed, inserted] = changes;
    expect(textOf(editor.state.doc, removed!.source!)).toBe("第三段");
    expect(removed!.candidate!.from).toBe(removed!.candidate!.to);
    expect(candidate.resolve(removed!.candidate!.from).parent.textContent).toBe("核心指标全部达成");
    expect(textOf(candidate, inserted!.candidate!)).toBe("请补充来源。");
    expect(inserted!.source!.from).toBe(inserted!.source!.to);
  });

  it("opens a read from the start with the document settings, outside the block count", () => {
    const editor = createEditor();
    const manager = getQuireAi(editor);
    const first = renderQuireAiDocumentView(editor.state.doc, manager.registry, manager.identity, { limit: 200, stories: true });
    expect(first.text.startsWith("## 文档设置\n页面：A4 纵向\n## 正文\n")).toBe(true);
    expect(first.listed).toBe(3);
    const next = renderQuireAiDocumentView(editor.state.doc, manager.registry, manager.identity, { from: first.blocks[1]!.id, limit: 200, stories: true });
    expect(next.text).not.toContain("文档设置");
  });

  it("lists changed settings without document ranges", () => {
    const editor = createEditor();
    const changes = compare(editor, json => { (json as { attrs?: Record<string, unknown> }).attrs = { paper: "A3" }; });
    expect(changes).toEqual([{ kind: "edited", section: "文档设置", excerpt: "页面", formats: [], text: [
      { kind: "same", text: "页面：A" }, { kind: "removed", text: "4" }, { kind: "inserted", text: "3" }, { kind: "same", text: " 纵向" }
    ] }]);
  });

  it("matches stories by their id when inserting one renumbers the titles of those after it", () => {
    const numbered = Node.create({
      name: "note", content: "paragraph+", addAttributes: () => ({ id: { default: null } }),
      addAiCapabilities: () => [{ kind: "structure", node: "note", role: "story", label: (node, document) => {
        let index = 0;
        let found = 0;
        document.descendants(child => { if (child.type.name === "note") { index += 1; if (child === node) found = index; } });
        return `批注 ${found}`;
      } }]
    });
    const editor = new Editor({ extensions: [doc, body, store, numbered, paragraph, text, bold], content: { type: "doc", content: [
      { type: "body", content: [{ type: "paragraph", content: [{ type: "text", text: "正文" }] }] },
      { type: "store", content: [
        { type: "note", attrs: { id: "a" }, content: [{ type: "paragraph", content: [{ type: "text", text: "甲" }] }] },
        { type: "note", attrs: { id: "b" }, content: [{ type: "paragraph", content: [{ type: "text", text: "乙" }] }] }
      ] }
    ] } });
    const changes = compare(editor, json => {
      json.content[1]!.content!.unshift({ type: "note", attrs: { id: "new" }, content: [{ type: "paragraph", content: [{ type: "text", text: "新" }] }] });
    });
    expect(changes).toMatchObject([{ kind: "inserted", section: "批注 1" }]);
  });

  it("does not report body blocks as changed when a section split renumbers the body sections", () => {
    const sections = Node.create({
      name: "doc", topNode: true, content: "body+ store",
      addAiCapabilities: () => [{ kind: "document-setting", name: "page", read: () => [] }]
    });
    const editor = new Editor({ extensions: [sections, body, store, note, paragraph, text, bold], content: { type: "doc", content: [
      { type: "body", content: [
        { type: "paragraph", content: [{ type: "text", text: "甲" }] },
        { type: "paragraph", content: [{ type: "text", text: "乙" }] }
      ] },
      { type: "body", content: [{ type: "paragraph", content: [{ type: "text", text: "丙" }] }] },
      { type: "store" }
    ] } });
    const changes = compare(editor, json => {
      const first = json.content[0]!.content!;
      json.content.splice(1, 0, { type: "body", content: [first.pop()] } as never);
    });
    expect(changes).toEqual([]);
  });

  describe("numbered parts", () => {
    const pages = Node.create({
      name: "doc", topNode: true, content: "page+",
      addAiCapabilities: () => {
        /** @param root - Document. @returns Every page part. */
        const parts = (root: PMNode) => {
          const list: { title: string; value: string; from: number; to: number }[] = [];
          root.forEach((child, from) => list.push({ title: `第 ${list.length + 1} 节`, value: String(child.attrs.paper), from, to: from + child.nodeSize }));
          return list;
        };
        return [{ kind: "document-setting", name: "page", parts, read: root => {
          const list = parts(root);
          return list.every(part => part.value === list[0]!.value) ? [{ label: "页面", value: list[0]!.value }]
            : list.map(part => ({ label: `${part.title}页面`, value: part.value }));
        } }];
      }
    });
    const page = Node.create({ name: "page", content: "block+", addAttributes: () => ({ paper: { default: "纵向" } }),
      addAiCapabilities: () => [{ kind: "structure", node: "page", role: "body" }] });
    /** @param paper - Page setup. @param texts - Paragraph texts; empty for an empty paragraph. @returns Page JSON. */
    const section = (paper: string, ...texts: string[]) => ({ type: "page", attrs: { paper }, content: texts.map(value => ({ type: "paragraph", ...(value ? { content: [{ type: "text", text: value }] } : {}) })) });
    /** @param before - Source pages. @param after - Candidate pages. @returns Changes. */
    const changed = (before: unknown[], after: unknown[]) => {
      const editor = new Editor({ extensions: [pages, page, paragraph, text, bold], content: { type: "doc", content: before as never } });
      return compare(editor, json => { json.content = after as never; });
    };

    it("counts a new landscape part with its empty paragraph as one change, whatever it renumbers", () => {
      const before = [section("纵向一", "甲"), section("纵向二", "乙"), section("纵向三", "丙"), section("纵向四", "丁")];
      expect(changed(before, [before[0], section("横向", ""), ...before.slice(1)]))
        .toMatchObject([{ kind: "inserted", excerpt: "第 2 节：横向", emptyBlocks: 1 }]);
    });

    it("does not count the rest of a split part, and keeps written content as its own change", () => {
      expect(changed([section("纵向", "甲", "乙")], [section("纵向", "甲"), section("横向", "图表", ""), section("纵向", "乙")]))
        .toMatchObject([{ kind: "inserted", excerpt: "第 2 节：横向", emptyBlocks: 1 }, { kind: "inserted", excerpt: "图表" }]);
    });

    it("counts the empty paragraph a new part leaves beside it as part of the insertion", () => {
      expect(changed([section("纵向", "甲", "乙")], [section("纵向", "甲", ""), section("横向", "图表"), section("纵向", "乙")]))
        .toMatchObject([{ kind: "inserted", excerpt: "第 2 节：横向", emptyBlocks: 1 }, { kind: "inserted", excerpt: "图表" }]);
    });

    it("reports a plain split, a removed part and a changed page setup", () => {
      expect(changed([section("纵向", "甲", "乙")], [section("纵向", "甲"), section("纵向", "乙")])).toMatchObject([{ kind: "inserted", excerpt: "第 2 节：纵向" }]);
      expect(changed([section("纵向", "甲"), section("横向", "乙")], [section("纵向", "甲")])).toMatchObject([{ kind: "removed", excerpt: "第 2 节：横向" }, { kind: "removed", excerpt: "乙" }]);
      expect(changed([section("纵向", "甲"), section("纵向", "乙")], [section("纵向", "甲"), section("横向", "乙")])).toMatchObject([{ kind: "edited", excerpt: "第 2 节" }]);
      expect(changed([section("纵向", "甲"), section("纵向", "乙")], [section("横向", "甲"), section("横向", "乙")])).toMatchObject([{ kind: "edited", excerpt: "页面" }]);
    });
  });
});
