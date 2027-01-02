import { mindMapLabelDefaultColor, mindMapLabelFills, toSimpleDetails, simpleKindLabel } from "./details";
import { expect, it } from "vitest";
import { readMindMapDocument, moveMindMapTopic, formatMindMapTopics, setMindMapLabelColors } from "@quirekit/mind-map";
import { fromSimpleTree, toSimpleTree } from "./mapping";

const source = readMindMapDocument({ version: 1, revision: 2, layout: "logical-left",
  root: { id: "r", text: "日程😀\n<script>", collapsed: false, children: [
    { id: "a", text: "分支", side: "left", collapsed: true, children: [
      { id: "b", text: "隐藏", collapsed: false, children: [] },
    ] },
  ] } });

it("round-trips independent collapsed trees and retains the original v1 undo state", () => {
  const free = moveMindMapTopic(source, "a", { x: 0, y: -120 }, "left");
  expect(fromSimpleTree(toSimpleTree(free), source)).toEqual(free);
  expect(fromSimpleTree(toSimpleTree(source), free)).toEqual(source);
});

it("round-trips ids, order, Unicode, direction and collapsed descendants", () => {
  const vendor = toSimpleTree(source);
  expect(fromSimpleTree(vendor, source)).toEqual(source);
  vendor.data.text = "修改";
  expect(source.root.text).toBe("日程😀\n<script>");
});

it("reads layout from each history entry and rejects misplaced or unsupported layouts", () => {
  const vendor = toSimpleTree({ ...source, layout: "logical-right" });
  expect(fromSimpleTree(vendor, source).layout).toBe("logical-right");
  Object.assign(vendor.children[0]!.data, { _quirekitLayout: "mind-map" });
  expect(() => fromSimpleTree(vendor, source)).toThrow(/metadata/);
  delete vendor.children[0]!.data._quirekitLayout;
  Object.assign(vendor.data, { _quirekitLayout: "timeline" });
  expect(() => fromSimpleTree(vendor, source)).toThrow(/layout/);
});

it.each(["attachmentUrl", "generalization", "outerFrame", "associativeLineTargets"])("rejects unsupported %s", (key) => {
  const vendor = toSimpleTree(source);
  Object.assign(vendor.data, { [key]: "unsupported" });
  expect(() => fromSimpleTree(vendor, source)).toThrow(/Unsupported/);
});

it("round-trips every style field and rejects invalid vendor styles or styles in old carriers", () => {
  const styled = formatMindMapTopics(source, ["r", "a"], { bold: false, fontSize: 22, color: "#112233", fill: "transparent",
    borderColor: "#556677", borderWidth: 3, shape: "rounded", lineColor: "#778899", lineWidth: 2, linePattern: "dashed", lineStyle: "elbow" });
  const tree = toSimpleTree(styled);
  expect(fromSimpleTree(tree, source)).toEqual(styled);
  Object.assign(tree.data, { fontSize: "broken" });
  expect(() => fromSimpleTree(tree, source)).toThrow(/style/);
  const old = toSimpleTree(source); Object.assign(old.data, { fontSize: 18 });
  expect(() => fromSimpleTree(old, source)).toThrow(/style/);
});

it("tolerates known transient selection metadata but rejects rich text", () => {
  const vendor = toSimpleTree(source);
  Object.assign(vendor, { smmVersion: "0.14.0-fix.3" });
  Object.assign(vendor.data, { isActive: true });
  expect(fromSimpleTree(vendor, source)).toEqual(source);
  Object.assign(vendor.data, { richText: true });
  expect(() => fromSimpleTree(vendor, source)).toThrow(/Rich text/);
});

it("round-trips topic kinds, properties and references, displaying them as tags that are never read back", () => {
  const map = readMindMapDocument({ version: 7, revision: 0, layout: "mind-map", floatingTopics: [], annotations: [],
    root: { id: "r", text: "签署", collapsed: false, children: [
      { id: "seal", text: "盖章确认", collapsed: false, children: [], details: { kind: "step", props: { flow: "placeSeal" } } },
      { id: "case", text: "用例", collapsed: false, children: [], details: { kind: "case", ref: "seal" } },
      { id: "old", text: "旧用例", collapsed: false, children: [], details: { ref: "gone" } },
    ] } });
  const vendor = toSimpleTree(map);
  const [seal, use, dangling] = vendor.children.map(child => child.data);
  const texts = (tags: { text: string }[] | undefined) => (tags ?? []).map(tag => tag.text);
  expect(texts(seal!.tag)).toEqual(["step"]);
  expect(texts(use!.tag)).toEqual(["case", "↗ 盖章确认"]);
  expect(texts(dangling!.tag)).toEqual(["↗ 引用已失效"]);
  use!.tag = [{ text: "edited by hand", style: { fill: "#000000" } }];
  expect(fromSimpleTree(vendor, map)).toEqual(map);
});

it("round-trips every marker group and shows labels as tags", () => {
  const map = readMindMapDocument({ version: 9, revision: 0, layout: "mind-map", floatingTopics: [], annotations: [],
    root: { id: "r", text: "认证", collapsed: false, children: [
      { id: "a", text: "实名认证", collapsed: false, children: [], details: { kind: "case", marker: "priority-1", flag: "flag-dark-blue", labels: ["回归", "P0"], tag: "tag-grey", task: "task-half", star: "star-red", person: "people-blue", symbol: "c_symbol_heart" } },
      { id: "b", text: "企业认证", collapsed: false, children: [], details: { flag: "flag-red" } },
    ] } });
  const vendor = toSimpleTree(map);
  const [first, second] = vendor.children.map(child => child.data);
  expect(first!.icon).toEqual(["qkmark_tag-grey", "qkmark_priority-1", "qkmark_task-half", "qkmark_flag-dark-blue", "qkmark_star-red", "qkmark_people-blue", "qkmark_c.symbol.heart"]);
  expect((first!.tag as { text: string }[]).map(tag => tag.text)).toEqual(["case", "回归", "P0"]);
  expect(second!.icon).toEqual(["qkmark_flag-red"]);
  expect(fromSimpleTree(vendor, map)).toEqual(map);
  for (const icon of [["qkmark_flag-pink"], ["qkmark_flag-red", "qkmark_flag-blue"], ["priority_1"]]) {
    second!.icon = icon;
    expect(() => fromSimpleTree(vendor, map)).toThrow("Unsupported mind map marker");
  }
});

it("shows a host kind name in the tag while keeping the stored identifier", () => {
  const document = readMindMapDocument({ version: 7, revision: 0, layout: "mind-map", root: { id: "r", text: "用例", collapsed: false, details: { kind: "case" }, children: [] }, floatingTopics: [], annotations: [] });
  const tree = toSimpleTree(document, simpleKindLabel([{ value: "case", label: "用例" }]));
  expect(tree.data.tag).toEqual([expect.objectContaining({ text: "用例" })]);
  expect(fromSimpleTree(tree, document).root.details).toEqual({ kind: "case" });
});

it("carries label colours through history and paints only the labels that have one", () => {
  const plain = readMindMapDocument({ version: 8, revision: 1, layout: "mind-map", root: { id: "r", text: "用例", collapsed: false, children: [],
    details: { labels: ["P0", "回归"] } }, floatingTopics: [], annotations: [] });
  const colored = setMindMapLabelColors(plain, { P0: "red" }), vendor = toSimpleTree(colored);
  expect(fromSimpleTree(vendor, plain)).toEqual(colored);
  expect(fromSimpleTree(toSimpleTree(plain), colored)).toEqual(plain);
  expect(vendor.data.tag).toEqual([{ text: "P0", style: { fill: mindMapLabelFills.red } }, { text: "回归", style: { fill: mindMapLabelDefaultColor } }]);
});

it("draws exact colours and turns the text dark on light ones", () => {
  const { tag } = toSimpleDetails({ labels: ["浅", "深"] }, undefined, undefined, { 浅: "#ffe08a", 深: "#123456" });
  expect(tag).toEqual([{ text: "浅", style: { fill: "#ffe08a", color: "#1e293b" } }, { text: "深", style: { fill: "#123456" } }]);
});

it("keeps white label text readable on every fill", () => {
  for (const fill of [...Object.values(mindMapLabelFills), mindMapLabelDefaultColor]) {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(fill.slice(at, at + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    expect(1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05), fill).toBeGreaterThanOrEqual(4.5);
  }
});
