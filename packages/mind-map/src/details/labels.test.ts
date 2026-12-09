import { describe, expect, it } from "vitest";
import { createMindMapDocument } from "../outline/create";
import { readMindMapDocument } from "../model/document";
import type { MindMapDocument } from "../model/types";
import { setMindMapTopicDetails } from "./operations";
import { editMindMapDiagram } from "../agent/edit";
import { copyMindMapTopics, pasteMindMapTopics } from "../clipboard/operations";
import { exportXmindContent } from "../xmind/export/content";
import { parseXmindContent } from "../xmind/content";

/** @returns Version 7 map with one case topic. */
function cases(): MindMapDocument {
  const base = createMindMapDocument({ text: "认证", children: [] });
  return readMindMapDocument({ ...base, version: 7, floatingTopics: [], annotations: [], root: { ...base.root, children: [
    { id: "case-1", text: "实名认证", collapsed: false, children: [], details: { kind: "case" } },
  ] } });
}

describe("topic flags and labels", () => {
  it("admits them from version 8 only, with distinct trimmed single-line labels", () => {
    const map = cases();
    const with_ = (details: object, version = 8) => ({ ...map, version, root: { ...map.root, children: [{ ...map.root.children[0]!, details }] } });
    expect(readMindMapDocument(with_({ flag: "flag-red", labels: ["回归", "P0"] })).root.children[0]!.details).toEqual({ flag: "flag-red", labels: ["回归", "P0"] });
    expect(() => readMindMapDocument(with_({ flag: "flag-red" }, 7))).toThrow("require document version 8");
    expect(() => readMindMapDocument(with_({ flag: "flag-pink" }))).toThrow("details.flag");
    for (const labels of [[], ["a", "a"], [" a"], ["a\nb"], ["x".repeat(65)], Array.from({ length: 21 }, (_, i) => `l${i}`)]) {
      expect(() => readMindMapDocument(with_({ labels }))).toThrow("details.labels");
    }
  });

  it("raises the document to version 8 when a topic gets one, for one or many topics", () => {
    expect(setMindMapTopicDetails(cases(), ["case-1"], { flag: "flag-green" }).version).toBe(8);
    expect(setMindMapTopicDetails(cases(), ["case-1"], { note: "说明" }).version).toBe(7);
    const labelled = setMindMapTopicDetails(cases(), ["case-1"], { labels: ["回归"] });
    expect(setMindMapTopicDetails(labelled, ["case-1"], { labels: null }).root.children[0]!.details).toEqual({ kind: "case" });
  });

  it("lets an Agent set and clear them", () => {
    const map = editMindMapDiagram(cases(), { topics: [{ id: "case-1", flag: "flag-blue", labels: ["冒烟", "P1"] }] });
    expect(map.root.children[0]!.details).toEqual({ kind: "case", flag: "flag-blue", labels: ["冒烟", "P1"] });
    expect(editMindMapDiagram(map, { topics: [{ id: "case-1", flag: null, labels: null }] }).root.children[0]!.details).toEqual({ kind: "case" });
  });

  it("travels through the clipboard", () => {
    const map = setMindMapTopicDetails(cases(), ["case-1"], { flag: "flag-red", labels: ["回归"] });
    const clipboard = copyMindMapTopics(map, ["case-1"]);
    expect(clipboard.version).toBe(6);
    const target = cases(), pasted = pasteMindMapTopics(target, clipboard, target.root.id, () => "copy-1");
    expect(pasted.document.version).toBe(8);
    expect(pasted.document.root.children.at(-1)!.details).toMatchObject({ flag: "flag-red", labels: ["回归"] });
  });

  it("round-trips through XMind markers and labels, with the kind as one more label", () => {
    const map = setMindMapTopicDetails(cases(), ["case-1"], { marker: "priority-1", flag: "flag-dark-blue", labels: ["回归"] });
    const exported = exportXmindContent(map);
    const topic = JSON.stringify(exported.content);
    expect(topic).toContain('"markers":[{"markerId":"priority-1"},{"markerId":"flag-dark-blue"}]');
    expect(topic).toContain('"labels":["回归","case"]');
    const imported = parseXmindContent(exported.content).sheets[0]!.document;
    expect(imported.version).toBe(8);
    expect(imported.root.children[0]!.details).toEqual({ marker: "priority-1", flag: "flag-dark-blue", labels: ["回归", "case"] });
  });

  it("normalizes blank, repeated and overlong XMind labels and reports it", () => {
    const result = parseXmindContent([{ rootTopic: { id: "r", title: "根", labels: [" 回归 ", "回归", "", "x".repeat(70)] } }]);
    expect(result.sheets[0]!.document.root.details?.labels).toEqual(["回归", "x".repeat(64)]);
    expect(result.diagnostics.map(item => item.path)).toContain("sheets[0].rootTopic.labels");
  });
});
