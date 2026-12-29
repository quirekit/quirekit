// @vitest-environment happy-dom
import { pasteQuireClipboardHtml, serializeQuireClipboardSlice } from "@quirekit/clipboard";
import { createEditor, type QuireJSONContent } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { WordNumbering } from "../../extension";
import { createWordNumberingInstance, getDefaultWordAbstractNumId, resolveWordNumberingRegistry, resolveWordParagraphNumbering } from "../../model";
import type { WordNumberingLevel } from "../../types";

/** @returns Registry with a 3-based multilevel list (`%1.`, `%2)`, `%3.` roman) and a bullet list. */
function registry() {
  let value = resolveWordNumberingRegistry(null);
  const ordered = createWordNumberingInstance(value, getDefaultWordAbstractNumId("ordered")); value = ordered.registry;
  const bullet = createWordNumberingInstance(value, getDefaultWordAbstractNumId("bullet")); value = bullet.registry;
  const id = value.nums[ordered.numId]!.abstractNumId, base = value.abstractNums[id]!;
  const level = (index: number, patch: Partial<WordNumberingLevel>) => ({ ...base.levels[String(index)]!, ...patch });
  value = { ...value, abstractNums: { ...value.abstractNums, [id]: { ...base, levels: { ...base.levels,
    "0": level(0, { format: "decimal", text: "%1.", start: 3 }), "1": level(1, { format: "lowerLetter", text: "%2)", start: 1 }),
    "2": level(2, { format: "chineseCounting", text: "第%3章", start: 1 }) } } } };
  return { value, ordered: ordered.numId, bullet: bullet.numId };
}

/** @param text - Paragraph text. @param numId - Instance. @param level - Level. @param startOverride - Restart. @returns Paragraph JSON. */
function item(text: string, numId?: string, level = 0, startOverride: number | null = null): QuireJSONContent {
  return { type: "paragraph", ...(numId ? { attrs: { wordNumbering: { numId, level, startOverride, task: null } } } : {}), content: [{ type: "text", text }] };
}

/** @param content - Paragraphs. @param value - Numbering registry. @returns Flat Classic numbering host. */
function host(content: QuireJSONContent[], value: unknown) {
  return createEditor({ extensions: [StarterKit.configure({ bulletList: false, orderedList: false, listItem: false, listKeymap: false }), WordNumbering],
    content: { type: "doc", attrs: { wordNumberingRegistry: value }, content } });
}

/** @param editor - Host. @param from - Start. @param to - End. @returns Copied HTML parsed into a document. */
function copy(editor: ReturnType<typeof host>, from: number, to: number): Document {
  const html = serializeQuireClipboardSlice({ editor, slice: editor.state.doc.slice(from, to) }).html;
  return new DOMParser().parseFromString(html, "text/html");
}

describe("copied list HTML", () => {
  it("writes nested lists with starts and Word's list definitions", () => {
    const { value, ordered, bullet } = registry();
    const editor = host([item("intro"), item("A", ordered), item("A1", ordered, 1), item("A1i", ordered, 2), item("B", ordered), item("dot", bullet)], value);
    const html = copy(editor, 0, editor.state.doc.content.size);
    const root = html.body.querySelector(":scope > ol")!;
    expect(html.body.querySelector(":scope > p")!.textContent).toBe("intro");
    expect([root.getAttribute("start"), root.getAttribute("type"), root.getAttribute("style")]).toEqual(["3", "1", "list-style-type:decimal"]);
    const items = root.querySelectorAll(":scope > li");
    expect([...items].map(element => element.getAttribute("style"))).toEqual(["mso-list:l0 level1 lfo1", "mso-list:l0 level1 lfo1"]);
    const nested = items[0]!.querySelector(":scope > ol")!;
    expect([nested.getAttribute("start"), nested.getAttribute("type")]).toEqual([null, "a"]);
    expect(nested.querySelector("li > ol")!.getAttribute("style")).toBe("list-style-type:simp-chinese-informal");
    expect(nested.querySelector("li > ol > li")!.getAttribute("style")).toBe("mso-list:l0 level3 lfo1");
    expect(html.body.querySelector(":scope > ul > li")!.getAttribute("style")).toBe("mso-list:l1 level1 lfo2");
    const css = html.querySelector("style")!.textContent!;
    expect(css).toContain('@list l0:level1 {mso-level-text:"%1.";mso-level-start-at:3;');
    expect(css).toContain('@list l0:level2 {mso-level-number-format:alpha-lower;mso-level-text:"%2)";');
    expect(css).toContain('@list l0:level3 {mso-level-number-format:chinese-counting;mso-level-text:"第%3章";');
    expect(css).toMatch(/@list l1:level1 \{mso-level-number-format:bullet;mso-level-text:"[^"]+";/u);
    editor.destroy();
  });

  it("starts a list that counts on from another at the number it shows", () => {
    const { value, ordered } = registry();
    const nums = Object.fromEntries(["1", "2"].map(id => [id, { id, abstractNumId: "own" }]));
    const definition = { ...value.abstractNums[value.nums[ordered]!.abstractNumId]!, id: "own" };
    const editor = host([item("A", "1"), item("B", "1"), item("C", "2")],
      { ...value, nums, abstractNums: { ...value.abstractNums, own: definition } });
    const lists = copy(editor, 0, editor.state.doc.content.size).body.querySelectorAll(":scope > ol");
    expect([...lists].map(list => list.getAttribute("start"))).toEqual(["3", "5"]);
    editor.destroy();
  });

  it("numbers a copied middle part on its own and starts a new list at a restart", () => {
    const { value, ordered } = registry();
    const editor = host([item("A", ordered), item("A1", ordered, 1), item("A2", ordered, 1), item("B", ordered), item("C", ordered, 0, 7)], value);
    const html = copy(editor, 9, editor.state.doc.content.size);
    const lists = html.body.querySelectorAll(":scope > ol");
    expect([...lists].map(list => list.querySelector(":scope > li")!.getAttribute("style"))).toEqual(
      ["mso-list:l0 level2 lfo1", "mso-list:l0 level1 lfo1", "mso-list:l1 level1 lfo2"]);
    expect([...lists].map(list => list.getAttribute("start"))).toEqual([null, "3", "7"]);
    expect(html.querySelector("style")!.textContent).toContain("@list l1:level1 {mso-level-text:\"%1.\";mso-level-start-at:7;");
    editor.destroy();
  });

  it("pastes the copied HTML back into Classic with its levels and start", () => {
    const { value, ordered } = registry();
    const source = host([item("A", ordered), item("A1", ordered, 1), item("B", ordered)], value);
    const html = serializeQuireClipboardSlice({ editor: source, slice: source.state.doc.slice(0, source.state.doc.content.size) }).html;
    const target = host([item("")], null);
    expect(pasteQuireClipboardHtml(target, html.replace(/<span data-quirekit-clipboard="[^"]*"><\/span>/u, ""))).toBe(true);
    const refs = target.getJSON().content!.map(node => resolveWordParagraphNumbering(node.attrs?.wordNumbering));
    expect(refs.map(ref => ref?.level)).toEqual([0, 1, 0]);
    expect(refs[0]!.startOverride).toBe(3);
    source.destroy(); target.destroy();
  });
});
