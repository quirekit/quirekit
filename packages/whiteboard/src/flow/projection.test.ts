import { expect, it } from "vitest";
import { analyzeWhiteboardFlow, createWhiteboardDocument, editWhiteboardScene, planWhiteboardFlow, projectWhiteboardFlow } from "../index";

const blank = createWhiteboardDocument("scope").scene;

it("orders bound steps and lists the heading and note separately even in reverse storage order", () => {
  const scene = editWhiteboardScene(blank, {
    nodes: [
      { id: "title", shape: "text", label: "退款审批" }, { id: "end", label: "归档" },
      { id: "memo", noteStyle: "tape", label: "仅供讨论" }, { id: "middle", label: "复核" }, { id: "start", label: "申请" }
    ],
    edges: [{ id: "two", from: "middle", to: "end" }, { id: "one", from: "start", to: "middle" }]
  });
  const projection = projectWhiteboardFlow(analyzeWhiteboardFlow(scene));
  expect(projection.steps.map(s => [s.key,s.label])).toEqual([["1","申请"],["2","复核"],["3","归档"]]);
  expect(projection.annotations.map(s => s.id)).toEqual(["title","memo"]);
  expect(projection.issues).toEqual([]);
  expect(projection.transitions.map(s => [s.from,s.to])).toEqual([["1","2"],["2","3"]]);
});

it("finds the whole manual extension, including an incoming step, and reserves existing business keys", () => {
  const rows = [{key:"M1",label:"申请",next:["B"]},{key:"B",label:"复核"}];
  const first = editWhiteboardScene(blank, planWhiteboardFlow(blank,{rows})!);
  const scene = editWhiteboardScene(first, {
    nodes: [{id:"extra",label:"归档"},{id:"send",label:"通知"},{id:"before",label:"收件"},{id:"other",label:"另一份图"}],
    edges: [{id:"send2",from:"extra",to:"send"},{id:"manual",from:"flow:n:B",to:"extra",label:"通过"},
      {id:"pre",from:"before",to:"flow:n:M1"}]
  });
  const report = analyzeWhiteboardFlow(scene);
  const before = JSON.stringify(report);
  const result = projectWhiteboardFlow(report, ["M1","B"]);
  expect(result.steps.map(s => s.key)).toEqual(["M2","M1","B","M3","M4"]);
  expect(result.extraNodes).toEqual(["before","extra","send"]);
  expect(result.extraEdges).toEqual(["pre","manual","send2"]);
  expect(result.transitions).toContainEqual({id:"manual",from:"B",to:"M3",label:"通过"});
  expect(result.issues).toEqual([]);
  expect(JSON.stringify(report)).toEqual(before);
});

it("retains ambiguity and rejects missing source nodes instead of inventing an end", () => {
  const scene = editWhiteboardScene(blank, { nodes: [{id:"a",label:"申请"}, {id:"b",label:"复核"}],
    edges: [{id:"path",from:"a",to:"b"}] });
  const report = analyzeWhiteboardFlow(scene);
  expect(() => projectWhiteboardFlow(report, ["missing"])).toThrow();
  const guessed = projectWhiteboardFlow({ ...report, edges: [{...report.edges[0]!, inferred:true}],
    issues: [{id:"path",code:"inferred"}] });
  expect(guessed.transitions).toEqual([]);
  expect(guessed.issues[0]?.code).toBe("inferred");
});
