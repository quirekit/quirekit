import { fauxAssistantMessage, fauxToolCall, type Context } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";
import { createQuireAiPiCoordinator } from "../coordinator";
import { createRunRequest, createTestDocument, createTestRuntime } from "../testing/fixtures";

/** @param context - Provider context. @returns The text of its first user message. */
const firstPrompt = (context: Context) => {
  const message = context.messages.find(item => item.role === "user");
  return typeof message?.content === "string" ? message.content : (message?.content ?? []).map(part => part.type === "text" ? part.text : "").join("");
};

/**
 * Answers every model request of a run whose main conversation hands two parts to helpers; a helper first tries
 * delegate itself, which it must not have.
 * @returns A response step that plays the main conversation and both helpers.
 */
function playParallelRun() {
  return (context: Context) => {
    const prompt = firstPrompt(context), results = context.messages.filter(message => message.role === "toolResult");
    const answered = results.length > 0;
    if (prompt.includes("<task>")) {
      if (results.length === 0) return fauxAssistantMessage([fauxToolCall("delegate", { tasks: ["a", "b"] })], { stopReason: "toolUse" });
      const refused = JSON.stringify(results[0]).includes("delegate") && (results[0] as { isError?: boolean }).isError === true;
      const part = prompt.includes("slides s3") ? "left" : "right";
      return results.length > 1 ? fauxAssistantMessage(`Drew the ${part} part${refused ? " without delegate" : ""}.`) : fauxAssistantMessage([fauxToolCall("document_edit", { value: part }, { id: `edit-${part}` })], { stopReason: "toolUse" });
    }
    return answered ? fauxAssistantMessage("All parts are drawn.")
      : fauxAssistantMessage([fauxToolCall("delegate", { tasks: ["Draw slides s3 and s4.", "Draw slides s5 and s6."] }, { id: "call-delegate" })], { stopReason: "toolUse" });
  };
}

describe("parallel helpers", () => {
  it("offers delegate only when the host allows helpers", async () => {
    const { runtime } = createTestRuntime([fauxAssistantMessage([fauxToolCall("delegate", { tasks: ["a", "b"] })], { stopReason: "toolUse" }), fauxAssistantMessage("Done.")]);
    const sdk = createTestDocument();
    const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test" });
    await coordinator.run(createRunRequest(sdk.document, { id: "plain" }));
    expect((await coordinator.getTranscript())[2]).toMatchObject({ role: "toolResult", isError: true });
    expect(sdk.invoke).not.toHaveBeenCalled();
    await coordinator.close();
    expect(() => createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test", maxHelpers: 5 })).toThrow(/from 2 to 4/u);
  });

  it("runs the helpers at the same time on the same request and returns one line from each", async () => {
    const { runtime } = createTestRuntime(Array.from({ length: 8 }, () => playParallelRun()));
    // The first write waits for the second to start, so the run finishes only when the helpers overlap.
    let release: () => void = () => undefined;
    const second = new Promise<void>(resolve => { release = resolve; });
    let writes = 0;
    const sdk = createTestDocument(async () => {
      writes += 1;
      if (writes === 1) await second;
      else release();
      return { value: { applied: true }, summary: "Applied." };
    });
    const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test", maxHelpers: 3 });
    const result = await coordinator.run(createRunRequest(sdk.document, { id: "parallel" }));
    expect(result.content).toBe("All parts are drawn.");
    expect(result.requests?.filter(request => !request.helper).map(request => request.tools)).toEqual([["delegate"], []]);
    for (const helper of [1, 2]) {
      expect(result.requests?.filter(request => request.helper === helper)).toMatchObject([
        { tools: ["delegate"], toolFailures: 1 }, { tools: ["document_edit"] }, { tools: [] }
      ]);
    }
    expect(sdk.invoke.mock.calls.map(([call]) => [call.toolName, call.requestId])).toEqual([["document_edit", "request-1"], ["document_edit", "request-1"]]);
    const transcript = await coordinator.getTranscript();
    expect(transcript.map(message => message.role)).toEqual(["user", "assistant", "toolResult", "assistant"]);
    const report = JSON.stringify(transcript[2]);
    expect(report).toContain("Part 1: done. Drew the left part without delegate.");
    expect(report).toContain("Part 2: done. Drew the right part without delegate.");
    await coordinator.close();
  });

  it("reports a helper that fails and lets the others finish", async () => {
    const { runtime } = createTestRuntime(Array.from({ length: 6 }, () => (context: Context) => {
      const prompt = firstPrompt(context), answered = context.messages.some(message => message.role === "toolResult");
      if (prompt.includes("<task>")) {
        if (prompt.includes("broken")) throw new Error("provider down");
        return answered ? fauxAssistantMessage("Drew it.") : fauxAssistantMessage([fauxToolCall("document_edit", { value: "x" })], { stopReason: "toolUse" });
      }
      return answered ? fauxAssistantMessage("Checked.") : fauxAssistantMessage([fauxToolCall("delegate", { tasks: ["Draw slides s3.", "Draw the broken slide s4."] })], { stopReason: "toolUse" });
    }));
    const sdk = createTestDocument();
    const coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Test", maxHelpers: 2 });
    await coordinator.run(createRunRequest(sdk.document, { id: "partial" }));
    const report = JSON.stringify((await coordinator.getTranscript())[2]);
    expect(report).toContain("Part 1: done.");
    expect(report).toMatch(/Part 2: stopped early/u);
    await coordinator.close();
  });
});
