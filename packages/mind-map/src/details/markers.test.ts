import { describe, expect, it } from "vitest";
import { createMindMapDocument } from "../outline/create";
import { readMindMapDocument } from "../model/document";
import type { MindMapDocument } from "../model/types";
import { setMindMapTopicDetails } from "./operations";
import { editMindMapDiagram } from "../agent/edit";
import { mindMapDiagramSchema } from "../agent/schema";
import { copyMindMapTopics, pasteMindMapTopics } from "../clipboard/operations";
import { exportXmindContent } from "../xmind/export/content";
import { parseXmindContent } from "../xmind/content";
import { mindMapMarkerGroups } from "./markers";

/** @returns Version 8 map with one flagged topic. */
function flagged(): MindMapDocument {
  const base = createMindMapDocument({ text: "计划", children: [] });
  return readMindMapDocument({ ...base, version: 8, floatingTopics: [], annotations: [], root: { ...base.root, children: [
    { id: "t-1", text: "上线", collapsed: false, children: [], details: { flag: "flag-red" } },
  ] } });
}

describe("XMind marker groups", () => {
  it("offers the seven groups of XMind's marker panel in its order", () => {
    expect(mindMapMarkerGroups.map(group => [group.group, group.offered.length])).toEqual([
      ["tag", 7], ["priority", 7], ["task", 7], ["flag", 7], ["star", 7], ["person", 7], ["symbol", 16]]);
    const all = mindMapMarkerGroups.flatMap(group => group.admitted);
    expect(new Set(all).size).toBe(all.length);
  });

  it("admits the new groups and priorities above 3 from version 9 only", () => {
    const map = flagged();
    const with_ = (details: object, version = 9) => ({ ...map, version, root: { ...map.root, children: [{ ...map.root.children[0]!, details }] } });
    const details = { marker: "priority-7", tag: "tag-green", task: "task-half", star: "star-yellow", person: "people-blue", symbol: "symbol-idea" };
    expect(readMindMapDocument(with_(details)).root.children[0]!.details).toEqual(details);
    expect(() => readMindMapDocument(with_({ star: "star-red" }, 8))).toThrow("require document version 9");
    expect(() => readMindMapDocument(with_({ marker: "priority-4" }, 8))).toThrow("require document version 9");
    expect(() => readMindMapDocument(with_({ star: "star-pink" }))).toThrow("details.star");
    expect(() => readMindMapDocument(with_({ task: "flag-red" }))).toThrow("details.task");
  });

  it("raises the document to version 9 and clears one group without touching the others", () => {
    const starred = setMindMapTopicDetails(flagged(), ["t-1"], { star: "star-red", task: "task-done" });
    expect(starred.version).toBe(9);
    expect(setMindMapTopicDetails(starred, ["t-1"], { star: null }).root.children[0]!.details).toEqual({ flag: "flag-red", task: "task-done" });
    expect(setMindMapTopicDetails(flagged(), ["t-1"], { marker: "priority-2" }).version).toBe(8);
  });

  it("lets an Agent set and clear markers within the schema", () => {
    const properties = mindMapDiagramSchema.properties.topics.items.properties as unknown as Record<string, { anyOf: [{ enum: string[] }] }>;
    expect(properties.symbol!.anyOf[0].enum).toContain("c_symbol_heart");
    expect(properties.marker!.anyOf[0].enum).toContain("priority-9");
    const map = editMindMapDiagram(flagged(), { topics: [{ id: "t-1", person: "people-green", marker: "priority-5" }] });
    expect(map.version).toBe(9);
    expect(editMindMapDiagram(map, { topics: [{ id: "t-1", person: null }] }).root.children[0]!.details).toEqual({ marker: "priority-5", flag: "flag-red" });
  });

  it("travels through the clipboard", () => {
    const clipboard = copyMindMapTopics(setMindMapTopicDetails(flagged(), ["t-1"], { symbol: "symbol-100" }), ["t-1"]);
    expect(clipboard.version).toBe(7);
    const target = flagged(), pasted = pasteMindMapTopics(target, clipboard, target.root.id, () => "copy-1");
    expect(pasted.document.version).toBe(9);
    expect(pasted.document.root.children.at(-1)!.details).toMatchObject({ symbol: "symbol-100", flag: "flag-red" });
  });

  it("round-trips through XMind in panel order and reports a second marker of one group", () => {
    const map = setMindMapTopicDetails(flagged(), ["t-1"], { marker: "priority-6", tag: "tag-dark-purple", task: "task-3oct", star: "star-gray", person: "people-dark-green", symbol: "c_symbol_flight" });
    const exported = JSON.stringify(exportXmindContent(map).content);
    expect(exported).toContain('"markers":[{"markerId":"tag-dark-purple"},{"markerId":"priority-6"},{"markerId":"task-3oct"},{"markerId":"flag-red"},{"markerId":"star-gray"},{"markerId":"people-dark-green"},{"markerId":"c_symbol_flight"}]');
    const imported = parseXmindContent(exportXmindContent(map).content).sheets[0]!.document;
    expect(imported.version).toBe(9);
    expect(imported.root.children[0]!.details).toEqual(map.root.children[0]!.details);
    const result = parseXmindContent([{ rootTopic: { id: "r", title: "根", markers: [{ markerId: "star-red" }, { markerId: "star-blue" }, { markerId: "smiley-laugh" }] } }]);
    expect(result.sheets[0]!.document.root.details).toEqual({ star: "star-red" });
    expect(result.diagnostics.map(item => item.path)).toEqual(expect.arrayContaining(["sheets[0].rootTopic.markers[1]", "sheets[0].rootTopic.markers[2]"]));
  });
});
