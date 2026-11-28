import { describe, expect, it } from "vitest";
import { createMindMapDocument } from "../outline/create";
import { readMindMapDocument, serializeMindMap } from "../model/document";
import type { MindMapDocument } from "../model/types";
import { setMindMapTopicDetails } from "./operations";
import { editMindMapDiagram } from "../agent/edit";
import { copyMindMapTopics, pasteMindMapTopics } from "../clipboard/operations";
import { exportXmindContent } from "../xmind/export/content";

/** @returns Version 6 map: root, a step library and one case. */
function steps(): MindMapDocument {
  const base = createMindMapDocument({ text: "签署", children: [] });
  return readMindMapDocument({ ...base, version: 6, floatingTopics: [], annotations: [], root: { ...base.root, children: [
    { id: "steps", text: "常用步骤", collapsed: false, children: [{ id: "step-seal", text: "盖章确认", collapsed: false, children: [] }] },
    { id: "case-9", text: "用例 9", collapsed: false, children: [] },
  ] } });
}

describe("topic kinds, properties and references", () => {
  it("admits them from version 7 only, bounded, never referring to the topic itself", () => {
    const map = steps();
    const tagged = { ...map, version: 7 as const, root: { ...map.root, children: [map.root.children[0]!, { ...map.root.children[1]!, details: { kind: "case", props: { id: "HG-9", expect: "ok" }, ref: "step-seal" } }] } };
    expect(readMindMapDocument(tagged).root.children[1]!.details).toEqual({ kind: "case", props: { id: "HG-9", expect: "ok" }, ref: "step-seal" });
    expect(() => readMindMapDocument({ ...tagged, version: 6 })).toThrow("require document version 7");
    const with_ = (details: object) => ({ ...tagged, root: { ...tagged.root, children: [tagged.root.children[0]!, { ...tagged.root.children[1]!, details }] } });
    expect(() => readMindMapDocument(with_({ kind: "Case" }))).toThrow("details.kind");
    expect(() => readMindMapDocument(with_({ props: { "1x": "a" } }))).toThrow("invalid key");
    expect(() => readMindMapDocument(with_({ ref: "case-9" }))).toThrow("refer to itself");
    expect(readMindMapDocument(with_({ ref: "gone" })).root.children[1]!.details?.ref).toBe("gone");
    expect(serializeMindMap(readMindMapDocument(JSON.parse(serializeMindMap(readMindMapDocument(tagged)))))).toBe(serializeMindMap(readMindMapDocument(tagged)));
  });

  it("raises the document to version 7 when a topic gets one", () => {
    const next = setMindMapTopicDetails(steps(), ["case-9"], { kind: "case" });
    expect(next.version).toBe(7);
    expect(setMindMapTopicDetails(steps(), ["case-9"], { note: "说明" }).version).toBe(6);
  });

  it("merges properties by key, clears with null and checks references after the whole edit", () => {
    let map = editMindMapDiagram(steps(), { topics: [
      { id: "step-new", text: "发证", parent: "steps", kind: "step", props: { flow: "issueCert", algorithm: "SM2" } },
      { id: "case-9", kind: "case", ref: "step-new" },
    ] });
    map = editMindMapDiagram(map, { topics: [{ id: "step-new", props: { algorithm: null, returns: "cert" } }] });
    const step = map.root.children[0]!.children[1]!;
    expect(step.details).toEqual({ kind: "step", props: { flow: "issueCert", returns: "cert" } });
    expect(map.root.children[1]!.details?.ref).toBe("step-new");
    expect(() => editMindMapDiagram(map, { topics: [{ id: "case-9", ref: "missing" }] })).toThrow("引用的主题不存在");
    expect(editMindMapDiagram(map, { topics: [{ id: "case-9", ref: null, kind: null }] }).root.children[1]!.details).toBeUndefined();
  });

  it("keeps references inside a pasted fragment pointing at the copies", () => {
    const map = editMindMapDiagram(steps(), { topics: [{ id: "case-9", parent: "steps" }, { id: "case-9", ref: "step-seal" }] });
    const clipboard = copyMindMapTopics(map, ["steps"]);
    expect(clipboard.version).toBe(5);
    let next = 0;
    const pasted = pasteMindMapTopics(map, clipboard, map.root.id, () => `copy-${++next}`);
    const copy = pasted.document.root.children.at(-1)!;
    const seal = copy.children.find(child => child.text === "盖章确认")!, caseCopy = copy.children.find(child => child.text === "用例 9")!;
    expect(caseCopy.details?.ref).toBe(seal.id);
  });

  it("exports the kind as an XMind label and reports what XMind cannot hold", () => {
    const map = editMindMapDiagram(steps(), { topics: [{ id: "case-9", kind: "case", props: { id: "HG-9" }, ref: "step-seal" }] });
    const result = exportXmindContent(map);
    expect(JSON.stringify(result)).toContain('"labels":["case"]');
    expect(result.diagnostics.map(item => item.path)).toEqual(expect.arrayContaining([expect.stringContaining("details.props"), expect.stringContaining("details.ref")]));
  });
});
