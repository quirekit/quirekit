import { describe, expect, it } from "vitest";
import { readMindMapDocument } from "../model/document";
import type { MindMapDocument, MindMapNode } from "../model/types";
import { findMindMapMatches } from "./find";
import { replaceMindMapMatches } from "./replace";

const map = readMindMapDocument({
  version: 9, revision: 1, layout: "mind-map",
  root: { id: "root", text: "Plan", collapsed: false, style: { bold: true, color: "#336699" }, children: [
    { id: "a", text: "plan A", collapsed: true, details: { labels: ["plan", "planning"], note: "plan notes", link: "https://plan.example/plan" }, children: [
      { id: "a1", text: "hidden plan", collapsed: false, children: [] }
    ] },
    { id: "b", text: "Budget", collapsed: false, children: [] }
  ] },
  floatingTopics: [{ root: { id: "free", text: "free plan", collapsed: false, children: [] }, position: { x: 400, y: 0 }, side: "right" }],
  annotations: [
    { id: "rel", kind: "relation", text: "plan link", from: "b", to: "free" },
    { id: "sum", kind: "summary", text: "plan summary", topicIds: ["a"] },
    { id: "box", kind: "boundary", text: "plan box", topicIds: ["b"] }
  ]
});

/** @param document - Map. @param id - Topic. @returns The topic. */
function topic(document: MindMapDocument, id: string): MindMapNode {
  const search = (node: MindMapNode): MindMapNode | undefined => node.id === id ? node : node.children.map(search).find(Boolean);
  return [document.root, ...(document.floatingTopics ?? []).map(item => item.root)].map(search).find(Boolean)!;
}

const all = ["text", "labels", "note", "link", "relation", "group"] as const;

describe("finding across a map", () => {
  it("searches topic text only by default and counts the other fields", () => {
    const result = findMindMapMatches(map, { text: "plan" });
    expect(result.matches.map(match => match.owner)).toEqual(["root", "a", "a1", "free"]);
    expect(result.elsewhere).toEqual({ labels: 2, note: 1, link: 2, relation: 1, group: 2 });
  });

  it("lists matches in reading order: trees in preorder, text, labels, note, link, then annotations", () => {
    const result = findMindMapMatches(map, { text: "plan", fields: all });
    expect(result.matches.map(({ field, owner, label, start }) => [field, owner, label, start])).toEqual([
      ["text", "root", undefined, 0], ["text", "a", undefined, 0], ["labels", "a", 0, 0], ["labels", "a", 1, 0],
      ["note", "a", undefined, 0], ["link", "a", undefined, 8], ["link", "a", undefined, 21], ["text", "a1", undefined, 7],
      ["text", "free", undefined, 5], ["relation", "rel", undefined, 0], ["group", "sum", undefined, 0], ["group", "box", undefined, 0]
    ]);
    expect(result.elsewhere).toEqual({});
  });

  it("limits a branch to its topics and the annotations touching them", () => {
    expect(findMindMapMatches(map, { text: "plan", fields: all, branch: "b" }).matches.map(match => match.owner)).toEqual(["rel", "box"]);
    expect(findMindMapMatches(map, { text: "plan", fields: ["text", "group"], branch: "a" }).matches.map(match => match.owner)).toEqual(["a", "a1", "sum"]);
    expect(findMindMapMatches(map, { text: "plan", branch: "missing" })).toEqual({ matches: [], elsewhere: {} });
  });
});

describe("replacing matches", () => {
  it("replaces every match of the searched fields only, keeping topic formatting and other fields", () => {
    const result = replaceMindMapMatches(map, { text: "plan" }, "goal");
    expect(result.replaced).toBe(4);
    expect(result.skipped).toEqual([]);
    expect(topic(result.document, "root")).toMatchObject({ text: "goal", style: { bold: true, color: "#336699" } });
    expect(topic(result.document, "a")).toMatchObject({ text: "goal A", collapsed: true, details: { note: "plan notes", labels: ["plan", "planning"] } });
    expect(result.document.annotations?.[0]?.text).toBe("plan link");
    expect(findMindMapMatches(result.document, { text: "plan" }).matches).toEqual([]);
  });

  it("replaces only the match at a reading-order position, and nothing for a position that no longer exists", () => {
    const one = replaceMindMapMatches(map, { text: "plan" }, "goal", 2);
    expect([topic(one.document, "root").text, topic(one.document, "a1").text]).toEqual(["Plan", "hidden goal"]);
    expect(one.replaced).toBe(1);
    const none = replaceMindMapMatches(map, { text: "plan" }, "goal", 9);
    expect(none).toEqual({ document: map, replaced: 0, skipped: [] });
  });

  it("treats the replacement literally", () => {
    expect(topic(replaceMindMapMatches(map, { text: "Budget" }, "$& $1").document, "b").text).toBe("$& $1");
  });

  it("skips a link that would become invalid, with all of its matches", () => {
    const result = replaceMindMapMatches(map, { text: "https://plan", fields: ["link"] }, "plan");
    expect(result.replaced).toBe(0);
    expect(result.skipped.map(skip => skip.reason)).toEqual(["invalid-link"]);
    expect(result.document).toBe(map);
    const valid = replaceMindMapMatches(map, { text: "plan", fields: ["link"] }, "goal");
    expect(topic(valid.document, "a").details?.link).toBe("https://goal.example/goal");
    expect(valid.replaced).toBe(2);
  });

  it("keeps labels valid and distinct", () => {
    const repeat = replaceMindMapMatches(map, { text: "ning", fields: ["labels"] }, "");
    expect(repeat.skipped.map(skip => skip.reason)).toEqual(["duplicate-label"]);
    const blank = replaceMindMapMatches(map, { text: "plan", fields: ["labels"], wholeWord: true }, "");
    expect(blank.skipped.map(skip => skip.reason)).toEqual(["invalid-label"]);
    const renamed = replaceMindMapMatches(map, { text: "plan", fields: ["labels"] }, "goal");
    expect(topic(renamed.document, "a").details?.labels).toEqual(["goal", "goalning"]);
  });

  it("removes a note emptied by the replacement", () => {
    const result = replaceMindMapMatches(map, { text: "plan notes", fields: ["note"] }, "");
    expect(topic(result.document, "a").details).not.toHaveProperty("note");
    expect(topic(result.document, "a").details?.link).toBe("https://plan.example/plan");
  });

  it("refuses captions over 160 characters and keeps whole characters in topic text", () => {
    const long = replaceMindMapMatches(map, { text: "plan", fields: ["relation"] }, "x".repeat(160));
    expect(long.skipped.map(skip => skip.reason)).toEqual(["invalid-text"]);
    const emoji = readMindMapDocument({ ...map, root: { ...map.root, text: "👍🏽 👍" } });
    expect(topic(replaceMindMapMatches(emoji, { text: "👍" }, "ok").document, "root").text).toBe("👍🏽 ok");
  });

  it("replaces captions of relations, summaries and boundaries", () => {
    const result = replaceMindMapMatches(map, { text: "plan", fields: ["relation", "group"] }, "goal");
    expect(result.document.annotations?.map(annotation => annotation.text)).toEqual(["goal link", "goal summary", "goal box"]);
  });
});
