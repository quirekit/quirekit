import { createEditor } from "@quirekit/core";
import { readBlockCatalog } from "@quirekit/extensions";
import { AllSelection, NodeSelection, Schema, Selection, SelectionRange, type Node as PMNode, type NodeType } from "@quirekit/pm";
import { describe, expect, it } from "vitest";
import { ClassicEditorKit } from "../../../extensions";
import type {
  ClassicEditorLocale,
  ClassicEditorRenderContext,
  ClassicEditorUiSemanticSnapshot
} from "../../../types";
import { resolveClassicEditorTargetStatus } from "./language";
import { classicEditorStatusTargetKey } from "./types";

describe("Classic target-aware status language", () => {
  it("counts structural blocks without confusing their boundary tokens with characters", () => {
    const editor = createTextEditor();
    const catalog = readBlockCatalog(editor)!, block = catalog.blocks[0]!;
    editor.commands.selectBlockRange({ anchor: block, focus: block, expectedDocumentRevision: catalog.revision });
    expect(resolveClassicEditorTargetStatus(createContext(editor, "en"))).toEqual({ kind: "blocks", source: "block-selection", text: "Selected blocks: 1" });
    editor.destroy();
  });
  it("prefers structured table facts over the current text caret", () => {
    const editor = createTextEditor();
    const context = createContext(editor, "zh-CN", {
      [classicEditorStatusTargetKey]: {
        kind: "table",
        rows: 3,
        columns: 4,
        row: 2,
        column: 3,
        mode: "edit"
      }
    });

    expect(resolveClassicEditorTargetStatus(context)).toEqual({
      kind: "table",
      source: "semantic",
      text: "表格 3 行 × 4 列，第 2 行第 3 列 · 编辑模式"
    });
  });

  it("keeps control, story, lock, and disabled reason language target-specific", () => {
    const editor = createTextEditor();
    const control = resolveClassicEditorTargetStatus(createContext(editor, "en", {
      [classicEditorStatusTargetKey]: {
        kind: "control",
        label: "Checkbox",
        mode: "fill",
        locked: true,
        reason: "Owner approval required"
      }
    }));
    const story = resolveClassicEditorTargetStatus(createContext(editor, "zh-CN", {
      [classicEditorStatusTargetKey]: {
        kind: "story",
        label: "页眉",
        mode: "read-only"
      }
    }));

    expect(control.text).toBe(
      "Control: Checkbox · Fill mode · Locked · Owner approval required"
    );
    expect(story.text).toBe("文档区域：页眉 · 只读模式");
  });

  it("counts only a proven Core text selection when semantic facts are absent", () => {
    const editor = createTextEditor();
    editor.commands.setTextSelection({ from: 1, to: 5 });

    expect(resolveClassicEditorTargetStatus(createContext(editor, "zh-CN")).text)
      .toBe("已选择 4 个字符");
  });

  it("names and counts selected cells, pictures and other objects without waiting for semantic facts", () => {
    const schema = new Schema({ nodes: {
      doc: { content: "block+" },
      paragraph: { content: "inline*", group: "block" },
      text: { group: "inline" },
      image: { group: "inline", inline: true },
      anchor: { group: "inline", inline: true, attrs: { drawing: { default: null } } },
      table: { content: "cell+", group: "block" },
      cell: { content: "paragraph+", tableRole: "cell" }
    } });
    const { anchor, cell, image, paragraph, table } = schema.nodes as Record<string, NodeType>;
    const doc = schema.node("doc", null, [
      paragraph!.create(null, [image!.create(), anchor!.create({ drawing: { kind: "picture" } }), anchor!.create({ drawing: { kind: "shape" } })]),
      table!.create(null, [1, 2, 3].map(() => cell!.create(null, paragraph!.create())))
    ]);
    const editor = createTextEditor();
    /** @param selection - Selection of the test document. @returns Chinese and English status. */
    const read = (selection: Selection) => (["zh-CN", "en"] as const).map(locale => resolveClassicEditorTargetStatus({
      ...createContext(editor, locale), editor: { state: { pm: { selection } } }
    } as unknown as ClassicEditorRenderContext).text);

    expect(read(NodeSelection.create(doc, 1))).toEqual(["已选中图片", "Picture selected"]);
    expect(read(NodeSelection.create(doc, 2))).toEqual(["已选中图片", "Picture selected"]);
    expect(read(NodeSelection.create(doc, 3))).toEqual(["已选中 1 个对象", "Selected objects: 1"]);
    expect(read(new CellSelection(doc, [6, 10, 14]))).toEqual(["已选中 3 个单元格", "Selected cells: 3"]);
    expect(read(new AllSelection(doc))).toEqual([`已选择 ${doc.content.size} 个字符`, `${doc.content.size} selected`]);
    editor.destroy();
  });
});

/** Cells selected as whole nodes, as the Word table model does. */
class CellSelection extends Selection {
  /** @param doc - Document. @param cells - Positions before the cells. */
  constructor(doc: PMNode, cells: readonly number[]) {
    super(doc.resolve(cells[0]!), doc.resolve(cells.at(-1)!), cells.map(cell =>
      new SelectionRange(doc.resolve(cell), doc.resolve(cell + doc.nodeAt(cell)!.nodeSize))));
  }
  /** @returns Whether both are the same selection. */
  eq(other: Selection): boolean { return other === this; }
  /** @returns The unchanged selection. */
  map(): Selection { return this; }
  /** @returns Nothing; the status bar never serializes the selection. */
  toJSON(): unknown { return null; }
}

/** @returns Headless Core editor with a stable paragraph text selection. */
function createTextEditor() {
  return createEditor({
    extensions: [ClassicEditorKit],
    content: { type: "doc", content: [{
      type: "paragraph",
      content: [{ type: "text", text: "Status language" }]
    }] }
  });
}

/**
 * Creates the render-context subset consumed by target status language.
 *
 * @param editor - Mounted or headless Core editor authority.
 * @param locale - Product interface locale.
 * @param values - Structured semantic values.
 * @returns Status render context.
 */
function createContext(
  editor: ReturnType<typeof createTextEditor>,
  locale: ClassicEditorLocale,
  values: Readonly<Record<string, unknown>> = {}
): ClassicEditorRenderContext {
  const semantic = {
    selection: null,
    target: null,
    values,
    mixed: [],
    can: {},
    reasons: {},
    busy: [],
    geometry: null,
    freshness: 1
  } satisfies ClassicEditorUiSemanticSnapshot;
  return {
    editor,
    locale,
    ui: { state: { semantic } }
  } as unknown as ClassicEditorRenderContext;
}
