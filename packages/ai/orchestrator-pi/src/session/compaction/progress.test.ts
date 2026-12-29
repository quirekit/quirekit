import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { expect, it, vi } from "vitest";
import { createQuireAiPiCoordinator } from "../../coordinator";
import type { QuireAiPiCompaction } from "../../types";
import { createRunRequest, createTestDocument, createTestRuntime } from "../../testing/fixtures";

/** @param summary - Reply to the summary request. @returns A conversation with two settled turns. */
async function conversation(...summary: Parameters<typeof createTestRuntime>[0]) {
  const { runtime } = createTestRuntime([fauxAssistantMessage("First."), fauxAssistantMessage("Second."), ...summary]);
  const { document } = createTestDocument();
  const agent = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Edit text.", requestWords: prompt => prompt.replace("<today/>", "") });
  await agent.run(createRunRequest(document, { id: "one", prompt: "<today/>Keep the title." }));
  await agent.run(createRunRequest(document, { id: "two", prompt: "<today/>Shorten it." }));
  const reports: QuireAiPiCompaction[] = [];
  return { agent, document, reports, onCompaction: (change: QuireAiPiCompaction) => { reports.push(change); } };
}

it("reports the size, the summary and the kept requests under one identity", async () => {
  const { agent, reports, onCompaction } = await conversation(fauxAssistantMessage("The title stays."));
  try {
    expect(await agent.compact(undefined, undefined, undefined, { onCompaction })).toBe(true);
    expect(reports.map(report => report.status)).toEqual(["running", "completed"]);
    expect(reports[1]).toMatchObject({ id: reports[0]!.id, summary: "The title stays.", requests: ["Keep the title."] });
    expect(reports[1]!.before).toBeGreaterThan(0);
    expect(reports[1]!.after).toBeGreaterThan(0);
  } finally { await agent.close(); }
});

it("chooses the kept requests again from the transcript on the next compaction", async () => {
  const received: string[] = [];
  const { agent, document, reports, onCompaction } = await conversation(fauxAssistantMessage("Summary one."), fauxAssistantMessage("Third."),
    context => { received.push(JSON.stringify(context)); return fauxAssistantMessage("Summary two."); });
  try {
    await agent.compact(undefined, undefined, undefined, { onCompaction });
    await agent.run(createRunRequest(document, { id: "three", prompt: "Now translate." }));
    expect(await agent.compact(undefined, undefined, undefined, { onCompaction })).toBe(true);
    expect(received[0]).toContain("Summary one.");
    expect(received[0]).not.toContain("kept-context");
    expect(reports.at(-1)).toMatchObject({ summary: "Summary two.", requests: ["Keep the title.", "Shorten it."] });
  } finally { await agent.close(); }
});

it.each(["signal", "abort"] as const)("stops through %s and leaves the conversation as it was", async way => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const { agent, document, reports, onCompaction } = await conversation(
    async () => { await held; return fauxAssistantMessage("Too late."); }, fauxAssistantMessage("Continued."));
  const stop = new AbortController();
  try {
    const before = await agent.getTranscript();
    const compacting = agent.compact(undefined, undefined, undefined, { signal: stop.signal, onCompaction });
    await vi.waitFor(() => expect(reports).toHaveLength(1));
    if (way === "signal") stop.abort(); else agent.abort();
    release();
    expect(await compacting).toBe(false);
    expect(reports.map(report => report.status)).toEqual(["running", "stopped"]);
    expect(await agent.getTranscript()).toEqual(before);
    expect((await agent.run(createRunRequest(document, { id: "next" }))).content).toBe("Continued.");
  } finally { await agent.close(); }
});

it("reports a failed summary", async () => {
  const { agent, reports, onCompaction } = await conversation(fauxAssistantMessage(""));
  try {
    await expect(agent.compact(undefined, undefined, undefined, { onCompaction })).rejects.toMatchObject({ code: "provider-failed" });
    expect(reports.map(report => report.status)).toEqual(["running", "failed"]);
  } finally { await agent.close(); }
});

it("writes the summary from the given review states instead of what the conversation last said", async () => {
  const received: string[] = [];
  const { agent, reports, onCompaction } = await conversation(
    context => { received.push(JSON.stringify(context)); return fauxAssistantMessage("The title edit was rejected."); });
  try {
    const states = ["Edits for \"Shorten it.\": rejected."];
    expect(await agent.compact(undefined, undefined, undefined, { onCompaction, reviews: () => states })).toBe(true);
    expect(received[0]).toContain("Shorten it.\\\": rejected.");
    expect(received[0]).toContain("Never call an edit pending");
    // The states also stay beside the summary, word for word, but are no request of the person.
    expect(reports.at(-1)).toMatchObject({ summary: "The title edit was rejected.", requests: ["Keep the title."] });
  } finally { await agent.close(); }
});

it("reads the review states again for a compaction inside a later request", async () => {
  const contexts: string[] = [];
  const { runtime } = createTestRuntime([fauxAssistantMessage("First."), fauxAssistantMessage("Second."), fauxAssistantMessage("Summary."),
    context => { contexts.push(JSON.stringify(context)); return fauxAssistantMessage("Next."); }]);
  const { document } = createTestDocument();
  const agent = createQuireAiPiCoordinator({ ...runtime, systemPrompt: "Edit text." });
  try {
    await agent.run(createRunRequest(document, { id: "zero" }));
    await agent.run(createRunRequest(document, { id: "one", reviews: () => ["stale"] }));
    expect(await agent.compact(undefined, undefined, undefined, { reviews: () => ["Edits: taken back."] })).toBe(true);
    await agent.run(createRunRequest(document, { id: "two" }));
    expect(contexts[0]).toContain("Edits: taken back.");
    expect(contexts[0]).not.toContain("stale");
  } finally { await agent.close(); }
});
