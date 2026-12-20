import type { AgentMessage, CompactionPreparation } from "@earendil-works/pi-agent-core";
import { fauxAssistantMessage, fauxToolCall, type ToolResultMessage } from "@earendil-works/pi-ai";
import { expect, it } from "vitest";
import { skillReferences } from "./continuation";
import { fixedTokens, projectedTokens, pruneReads } from "./pressure";

const body = "a".repeat(12_000);

/**
 * @param id - Unique call id.
 * @param name - Tool name.
 * @param args - Arguments sent to that tool.
 * @param result - Result fields for this case.
 * @returns Matching call and result.
 */
function pair(id: string, name = "document_read", args: Record<string, string> = { section: "1" },
  result: Partial<ToolResultMessage> = {}): AgentMessage[] {
  return [
    fauxAssistantMessage(fauxToolCall(name, args, { id }), { stopReason: "toolUse" }),
    { role: "toolResult", toolCallId: id, toolName: name, timestamp: 0, isError: false,
      content: [{ type: "text", text: body }], details: { copy: body }, ...result }
  ];
}

/**
 * @param old - Old messages eligible for compression.
 * @param recent - Messages that must be retained verbatim.
 * @returns Preparation just over the 128k automatic threshold.
 */
function preparation(old: AgentMessage[], recent: AgentMessage[]): CompactionPreparation {
  return {
    messagesToSummarize: old, retainedTail: recent, turnPrefixMessages: [], isSplitTurn: false,
    tokensBefore: 112_000, previousSummary: "Keep the user's correction.",
    settings: { enabled: true, reserveTokens: 16_384, keepRecentTokens: 20_000 },
    fileOps: { read: new Set(), edited: new Set(), written: new Set() }
  };
}

it("accounts for Chinese text in the instruction, summary and retained messages without billing old assistant usage", () => {
  const text = "文档".repeat(2_000);
  expect(fixedTokens(text, [])).toBeGreaterThan(2_000);
  expect(projectedTokens(text, [])).toBeGreaterThan(2_000);
  expect(projectedTokens("Done", [{ role: "user", content: text, timestamp: 0 }])).toBeGreaterThan(2_000);
  expect(projectedTokens("Done", [fauxAssistantMessage(text)])).toBeGreaterThan(2_000);
  expect(projectedTokens("Done", [fauxAssistantMessage("A".repeat(4_000))])).toBeLessThan(1_200);
});

it("keeps the latest exact copy, call pairs, previous decisions and the durable original", () => {
  const old = pair("first");
  const original = structuredClone(old);
  const recent = pair("next");
  const state = preparation(old, recent);
  const local = pruneReads(state, 111_616, 300);
  expect(local?.summary).toBe(state.previousSummary);
  expect(local?.retainedTail[0]).toEqual(old[0]);
  expect(local?.retainedTail[1]).toMatchObject({ role: "toolResult", toolCallId: "first" });
  expect(JSON.stringify(local?.retainedTail[1])).not.toContain(body);
  expect(local?.retainedTail.slice(2)).toEqual(recent);
  expect(old).toEqual(original);
  expect(pruneReads(state, 100_000, 300)).toBeUndefined();
  expect(pruneReads(state, 111_616, 110_000)).toBeUndefined();
  expect(pruneReads(preparation([], [...old, ...recent]), 111_616, 300)).toBeUndefined();
});

it("leaves different queries, changed text, errors, images, skills and write receipts alone", () => {
  const old = pair("a");
  for (const other of [
    pair("b", "document_read", { section: "2" }),
    pair("b", "document_help"),
    pair("b", "document_read", undefined, { content: [{ type: "text", text: body + "change" }] }),
    pair("b", "document_read", undefined, { isError: true }),
    pair("b", "document_read", undefined, { content: [{ type: "text", text: body }, { type: "image", data: "AA==", mimeType: "image/png" }] })
  ]) expect(pruneReads(preparation(old, other), 111_616, 300)).toBeUndefined();
  for (const name of ["document_edit", "skill_read"]) {
    expect(pruneReads(preparation(pair("a", name), pair("b", name)), 111_616, 300)).toBeUndefined();
  }
});

it("keeps only a bounded list of successful, distinct skill reads", () => {
  const references = skillReferences([
    ...pair("1", "skill_read", { id: "old" }),
    ...["one", "two", "three", "four", "four"].flatMap((file, i) => pair("read-" + i, "skill_read", { id: "guide", file })),
    ...pair("7", "skill_read", { id: "failed" }, { isError: true })
  ]);
  expect(references.match(/"guide"/g)).toHaveLength(4);
  expect(references).toContain('"file":"four"');
  expect(references).not.toMatch(/failed|old|a{20}/);
});
