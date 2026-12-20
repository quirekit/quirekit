import { describe, expect, it } from "vitest";
import { generateQuireAiDiagram } from "./generate";

describe("diagram generation", () => {
  it("sends the passage with the published schema and decodes a fenced JSON answer", async () => {
    let sent: { system: string; prompt: string } | undefined;
    const model = {
      complete: async (input: { system: string; prompt: string }) => {
        sent = input;
        return { text: "```json\n{\"root\":\"预算\",\"topics\":[]}\n```", usage: undefined };
      }
    };
    const patch = await generateQuireAiDiagram({ kind: "mindMap", text: "预算分为三部分。​", schema: { type: "object" },
      model: model as never, signal: new AbortController().signal });
    expect(patch).toEqual({ root: "预算", topics: [] });
    expect(sent!.system).toMatch(/mind map/u);
    expect(JSON.parse(sent!.prompt)).toEqual({ schema: { type: "object" }, passage: "预算分为三部分。" });
  });

  it("rejects answers that are not one JSON object", async () => {
    const model = { complete: async () => ({ text: "[1, 2]", usage: undefined }) };
    await expect(generateQuireAiDiagram({ kind: "flowchart", text: "先申请，再审批。", schema: {},
      model: model as never, signal: new AbortController().signal })).rejects.toThrow(/invalid diagram/u);
  });
});
