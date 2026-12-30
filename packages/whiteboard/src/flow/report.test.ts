import { expect, it } from "vitest";
import { analyzeWhiteboardFlow, createWhiteboardDocument, editWhiteboardScene, planWhiteboardFlow } from "../index";

const blank = createWhiteboardDocument("review").scene;
const rows = [{ key: "a", label: "审批", next: ["b","c"], conditions: ["通过","退回"] },
  { key: "b", label: "结束" }, { key: "c", label: "修改", next: ["a"] }];

it("keeps conditions editable and reports the exact semantic delta", () => {
  const first = editWhiteboardScene(blank, planWhiteboardFlow(blank, { rows })!);
  const original = analyzeWhiteboardFlow(first);
  expect(original.edges.map(edge => edge.label)).toEqual(["通过","退回",""]);
  expect(original.issues.some(issue => issue.code === "cycle")).toBe(true);
  const changed = [{ ...rows[0]!, conditions: ["已批准","退回"] }, ...rows.slice(1)];
  const next = editWhiteboardScene(first, planWhiteboardFlow(first, { rows: changed, previous: rows })!);
  expect(analyzeWhiteboardFlow(next, original).changed).toEqual(["flow:e:a:b"]);
  expect(planWhiteboardFlow(next, { rows: changed, previous: changed })).toBeNull();
  expect(() => planWhiteboardFlow(next, { rows, previous: rows })).toThrow();
  expect(() => planWhiteboardFlow(blank, { rows: [{ ...rows[0]!, conditions: [] }, ...rows.slice(1)] })).toThrow();
});
it("marks guesses and never modifies free marks, disconnected nodes or frame membership", () => {
  const scene = editWhiteboardScene(blank, { nodes: [{ id: "x", x: 0, y: 0, label: "输入" }, { id: "y", x: 500, y: 0, label: "输出" }] });
  const input = { ...scene, elements: [...scene.elements,
    { id: "arrow", type: "arrow", x: 203, y: 40, points: [[0,0],[292,0]] },
    { id: "ink", type: "freedraw", groupIds: ["team"], frameId: "area", points: [[1,2],[2,3]] }] };
  const report = analyzeWhiteboardFlow(input);
  expect(report.edges[0]).toMatchObject({ from: "x", to: "y", inferred: true });
  expect(report.nodes.at(-1)).toMatchObject({ role: "ink", groups: ["team"], frame: "area" });
  expect(report.issues.map(i => i.code)).toContain("unreadable");
  expect(input.elements.at(-2)).not.toHaveProperty("startBinding");
});
it("reports each disconnected path once and leaves isolated shapes separate", () => {
  const rows = ["A","B","C","D","E"].map(key => ({ key, label: key, next: key === "A" ? ["B"] : key === "D" ? ["C"] : [] }));
  const report = analyzeWhiteboardFlow(editWhiteboardScene(blank, planWhiteboardFlow(blank, { rows })!));
  expect(report.issues.filter(issue => issue.code === "disconnected")).toEqual([{ code: "disconnected", id: "flow:n:C" }]);
  expect(report.issues.filter(issue => issue.code === "isolated")).toEqual([{ code: "isolated", id: "flow:n:E" }]);
});
