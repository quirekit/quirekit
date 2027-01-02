import { describe, expect, it } from "vitest";
import { editMindMapDiagram } from "../../agent/edit";
import { copyMindMapTopics, pasteMindMapTopics } from "../../clipboard/operations";
import { parseMindMap, readMindMapDocument, serializeMindMap } from "../../model/document";
import type { MindMapDocument } from "../../model/types";
import { createMindMapDocument } from "../../outline/create";
import { replaceMindMapMatches } from "../../search/replace";
import { exportXmindContent } from "../../xmind/export/content";
import { applyMindMapTheme } from "../../themes/apply";
import { setMindMapTopicDetails } from "../operations";
import { setMindMapLabelColors } from "./operations";

/** @returns Map whose two topics share one label. */
function map(): MindMapDocument {
  const base = createMindMapDocument({ text: "用例", children: [{ text: "登录", children: [] }, { text: "退出", children: [] }] });
  return setMindMapTopicDetails(setMindMapTopicDetails(base, ["topic-2"], { labels: ["P0", "回归"] }), ["topic-3"], { labels: ["P0"] });
}
/** @returns Identity allocator for pasted topics. */
function ids(): () => string { let next = 0; return () => `pasted-${++next}`; }

describe("label colours", () => {
  it("raises only coloured maps to version 10 and survives a save", () => {
    const source = map(), colored = setMindMapLabelColors(source, { P0: "red" });
    expect(source.version).toBe(8);
    expect(colored).toMatchObject({ version: 10, labelColors: { P0: "red" } });
    expect(parseMindMap(serializeMindMap(colored))).toEqual(colored);
    expect(setMindMapLabelColors(colored, { P0: "red" })).toBe(colored);
    expect(setMindMapLabelColors(colored, { P0: null })).not.toHaveProperty("labelColors");
  });

  it("refuses unknown colours, impossible labels and earlier versions", () => {
    expect(() => setMindMapLabelColors(map(), { P0: "crimson" as never })).toThrow("unsupported colour");
    expect(() => setMindMapLabelColors(map(), { " P0": "red" })).toThrow("labelColors");
    expect(() => readMindMapDocument({ ...setMindMapLabelColors(map(), { P0: "red" }), version: 9 })).toThrow("require version 10");
  });

  it("keeps an exact colour in its one written form", () => {
    const colored = setMindMapLabelColors(map(), { P0: "#12ab9f" });
    expect(parseMindMap(serializeMindMap(colored)).labelColors).toEqual({ P0: "#12ab9f" });
    for (const color of ["#12AB9F", "#fff", "#12ab9f80", "teal"]) expect(() => setMindMapLabelColors(map(), { P0: color as never })).toThrow("unsupported colour");
  });

  it("keeps colours through content edits and themes", () => {
    const colored = setMindMapLabelColors(map(), { P0: "red" });
    expect(applyMindMapTheme(setMindMapTopicDetails(colored, ["topic-2"], { labels: null }), "ink").labelColors).toEqual({ P0: "red" });
  });

  it("copies the colours a fragment uses and lets the receiving map keep its own", () => {
    const fragment = copyMindMapTopics(setMindMapLabelColors(map(), { P0: "red", 回归: "blue", 未用: "green" }), ["topic-2"]);
    expect(fragment).toMatchObject({ version: 8, labelColors: { P0: "red", 回归: "blue" } });
    const blank = createMindMapDocument({ text: "空白", children: [] });
    expect(pasteMindMapTopics(blank, fragment, blank.root.id, ids()).document).toMatchObject({ version: 10, labelColors: { P0: "red", 回归: "blue" } });
    const own = setMindMapTopicDetails(blank, [blank.root.id], { labels: ["P0"] });
    expect(pasteMindMapTopics(own, fragment, own.root.id, ids()).document.labelColors).toEqual({ 回归: "blue" });
  });

  it("carries the colour to a renamed label", () => {
    const result = replaceMindMapMatches(setMindMapLabelColors(map(), { P0: "red" }), { text: "P0", fields: ["labels"] }, "最高");
    expect(result.replaced).toBe(2);
    expect(result.document.labelColors).toEqual({ P0: "red", 最高: "red" });
  });

  it("lets an Agent set them and reports them missing from XMind", () => {
    const colored = editMindMapDiagram(map(), { labelColors: { P0: "red" } });
    expect(colored.labelColors).toEqual({ P0: "red" });
    expect(exportXmindContent(colored).diagnostics).toContainEqual(expect.objectContaining({ path: "sheets[0].labelColors" }));
  });
});
