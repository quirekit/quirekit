import { expect, it, vi } from "vitest";
import { createAiChatController } from "../session/controller";
import { createChatFixture } from "../session/fixture.test-support";
import { projectChatMessages } from "./projection";
import type { QuireKitChatMessagePart } from "@quirekit/ui";
import type { ProcessSequence } from "./process/types";

/** @param parts - Timeline sent to the workspace. @returns Individual facts, including steps in summaries. */
function facts(parts: readonly QuireKitChatMessagePart[] = []): QuireKitChatMessagePart[] {
  return parts.flatMap<QuireKitChatMessagePart>(part => part.kind === "custom" && part.name === "process-steps"
    ? (part.data as ProcessSequence).steps.map(step => step.part) : [part]);
}

it("keeps sent attachments in selection order above the optional user text", () => {
  const base = createAiChatController(createChatFixture().options).getSnapshot();
  const attachments = [
    { id: "photo", name: "photo.png", kind: "image", mediaType: "image/png", size: 3, data: "YWJj" },
    { id: "notes", name: "notes.txt", kind: "text", mediaType: "text/plain", size: 4, data: "text" },
    { id: "slide", name: "slide.png", kind: "image", mediaType: "image/png", size: 3, data: "ZGVm" }
  ] as const;
  /** @param content - Optional caption from the conversation. @returns Visible message parts. */
  const project = (content: string) => projectChatMessages({ ...base, messages: [
    { role: "user", id: "sent", createdAt: "2026-11-20", content, attachments }
  ] }, "en")[0]!.parts;
  const media = { kind: "attachment", id: "sent:attachments", layout: "wrap", items: [
    { id: "photo", url: "data:image/png;base64,YWJj" },
    { id: "notes", actions: ["open"], name: "notes.txt", size: 4 },
    { id: "slide", url: "data:image/png;base64,ZGVm" }
  ] };
  expect(project("Compare")).toMatchObject([media, { kind: "text", id: "sent:text", text: "Compare" }]);
  expect(project("")).toMatchObject([media]);
  expect(project("  ")).toMatchObject([media]);
});

it("restores assistant answers once, settles earlier reasoning and only offers copy for actual text", () => {
  const base = createAiChatController(createChatFixture().options).getSnapshot();
  const assistant = { role: "assistant" as const, createdAt: "2026-11-20", id: "answer", content: "Restored answer" };
  const reasoning = { kind: "reasoning" as const, id: "thought", content: "Working", status: "streaming" as const };
  const text = { kind: "content" as const, id: "body", content: "Restored answer" };
  /** @param messages - Messages as stored by current or earlier hosts. @returns The first visible answer. */
  const project = (messages: typeof base.messages) => projectChatMessages({ ...base, messages }, "en")[0]!;
  expect(project([assistant]).parts).toMatchObject([{ kind: "text", format: "markdown", text: assistant.content, state: "complete" }]);
  expect(facts(project([{ ...assistant, parts: [reasoning] }]).parts)).toMatchObject([{ state: "complete" }, { text: assistant.content }]);
  expect(facts(project([{ ...assistant, parts: [reasoning, text], pending: true, status: "streaming" }]).parts))
    .toMatchObject([{ state: "complete" }, { state: "streaming" }]);
  const working = { ...assistant, content: "", pending: true, status: "streaming" as const };
  expect(project([{ ...working, parts: [reasoning] }]).statusText).toBe("");
  expect(project([{ ...working, parts: [{ ...reasoning, status: "available" }] }]).statusText).toBeUndefined();
  const stopped = project([{ ...assistant, content: "", parts: [reasoning], status: "stopped" }]);
  expect(facts(stopped.parts)).toMatchObject([{ state: "stopped" }]);
  expect(stopped.statusText).toContain("stopped");
  expect(stopped.copyText).toBeUndefined();
});

it("shows unconfirmed tools after interruption and updates the same row on a late document receipt", async () => {
  const fixture = createChatFixture();
  const operation = { id: "write", documentId: "fixture", toolName: "document_edit", committed: false, receipts: [] };
  fixture.options.responder.respond = async () => {
    fixture.emit({ type: "operation", operation: { ...operation, status: "running" } });
    throw { code: "timeout" };
  };
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Revise the title"); await controller.submit();
  expect(facts(projectChatMessages(controller.getSnapshot(), "en")[1]!.parts))
    .toMatchObject([{ id: "operation:write", state: "interrupted" }]);
  fixture.emit({ type: "operation", operation: { ...operation, status: "completed", committed: true } });
  const [written] = facts(projectChatMessages(controller.getSnapshot(), "en")[1]!.parts);
  expect(written).toMatchObject({ id: "operation:write", state: "succeeded" });
  expect(written).not.toHaveProperty("stateLabel");
  await controller.destroy();
});

it("uses the detail renderer for a completed structured answer while keeping the final text available", async () => {
  const detail = { sections: ["First", "Last"] };
  const fixture = createChatFixture({ respond: async request => {
    request.onReasoningDelta("Checking the sections.");
    request.onContentDelta("Interim answer", detail);
    return { content: "Complete answer", contentInDetail: true, detail };
  } });
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Summarize");
  await controller.submit();
  const snapshot = controller.getSnapshot();
  const reply = snapshot.messages.at(-1)!;
  expect(reply).toMatchObject({ content: "Complete answer", detail, contentInDetail: true, status: "complete" });
  expect(reply.parts?.filter(part => part.kind === "content")).toMatchObject([{ content: "Complete answer" }]);
  const host = projectChatMessages(snapshot, "en", { detailRenderer: true }).at(-1)!;
  expect(host.copyText).toBe("Complete answer");
  expect(facts(host.parts)).toMatchObject([
    { kind: "reasoning", text: "Checking the sections." },
    { kind: "custom", name: "assistant-detail", data: detail }
  ]);
  const fallback = projectChatMessages(snapshot, "en").at(-1)!;
  expect(facts(fallback.parts).filter(part => part.kind === "text")).toMatchObject([{ text: "Complete answer" }]);
  await controller.destroy();
});

it("retains each historical failure category without exposing arbitrary exception bodies", async () => {
  const fixture = createChatFixture({ respond: vi.fn()
    .mockRejectedValueOnce({ code: "timeout", message: "private provider response" })
    .mockRejectedValueOnce({ code: "unexpected-private-code", message: "private provider response" }) });
  const controller = createAiChatController(fixture.options);
  controller.setDraft("First");
  await controller.submit();
  controller.setDraft("Second");
  await controller.submit();
  const messages = projectChatMessages(controller.getSnapshot(), "zh-CN");
  expect(messages[1]?.statusText).toContain("模型响应超时");
  expect(messages[3]?.statusText).toContain("本轮未完成");
  expect(JSON.stringify(messages)).not.toContain("private");
});

it("keeps a successful document receipt visible when the model later fails", async () => {
  const fixture = createChatFixture();
  fixture.options.responder.respond = async () => {
    fixture.emit({ type: "operation", operation: {
      id: "committed-operation", documentId: "fixture", toolName: "edit", status: "completed", committed: true, receipts: []
    } });
    throw { code: "provider-failed" };
  };
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Change document");
  await controller.submit();
  const assistant = projectChatMessages(controller.getSnapshot(), "zh-CN")[1]!;
  expect(assistant.state).toBe("error");
  const operation = facts(assistant.parts).find(part => part.kind === "tool");
  expect(operation).toMatchObject({ kind: "tool", state: "succeeded" });
  expect(operation?.kind === "tool" && JSON.parse(operation.output!)).toMatchObject({ document: { committed: true } });
  expect(assistant.parts?.some(part => part.kind === "notice")).toBe(false);
});

it("reports skipped edits and actual writes separately from successful tool delivery", async () => {
  const fixture = createChatFixture();
  fixture.options.responder.respond = async () => {
    for (const [id, committed, failed, unprocessed] of [
      ["unchanged", false, [], 0], ["invalid", false, [{ operation: 1 }], 0],
      ["partial", true, [{ operation: 2 }], 1]
    ] as const) {
      fixture.emit({ type: "operation", operation: { id, documentId: "fixture", toolName: "document_edit",
        status: "completed", committed, receipts: [], result: { summary: "", value: { edit: { failed, unprocessed } } } } });
    }
    return { content: "Review the outcomes." };
  };
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Edit the document"); await controller.submit();
  const parts = projectChatMessages(controller.getSnapshot(), "zh-CN")[1]!.parts!;
  expect(facts(parts).filter(part => part.kind === "tool").map(part => part.stateLabel))
    .toEqual(["文档无改动", "1 项未执行，文档未修改", "已写入部分修改，另有 2 项未执行"]);
  const [sequence] = parts.flatMap(part => part.kind === "custom" && part.name === "process-steps" ? [part.data as ProcessSequence] : []);
  expect(sequence?.steps.map(step => step.attention)).toEqual([false, true, true]);
  await controller.destroy();
});

it("projects semantic document actions while hiding scheduling and chunk diagnostics", async () => {
  const fixture = createChatFixture({ respond: async request => {
    const shared = { runId: request.id, status: "running" as const, startedAt: new Date().toISOString() };
    request.onTrace({ ...shared, id: "agent", kind: "agent", label: "Document Agent" });
    request.onTrace({ ...shared, id: "model", kind: "model", label: "Model turn 1" });
    request.onReasoningDelta("I will check the selected text.");
    request.onTrace({ ...shared, id: "read", kind: "tool-call", toolName: "document_read", label: "document_read", detail: "96 argument characters · 1 chunks", arguments: { target: "selection" } });
    request.onTrace({ ...shared, id: "write", kind: "tool-result", toolName: "document_edit", label: "document_edit result", result: { applied: true } });
    request.onTrace({ ...shared, id: "unknown", kind: "tool-call", toolName: "custom_internal_name", label: "custom_internal_name" });
    return { content: "Done." };
  } });
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Read and edit");
  await controller.submit();
  const snapshot = controller.getSnapshot();
  const chinese = projectChatMessages(snapshot, "zh-CN")[1]!;
  const english = projectChatMessages(snapshot, "en")[1]!;
  expect(facts(chinese.parts).filter(part => part.kind === "tool").map(part => part.title)).toEqual(["读取文档", "修改文档", "文档操作"]);
  expect(facts(english.parts).filter(part => part.kind === "tool").map(part => part.title)).toEqual(["Read document", "Edit document", "Document operation"]);
  expect(facts(chinese.parts)).toContainEqual(expect.objectContaining({ kind: "reasoning", text: "I will check the selected text." }));
  expect(chinese.parts).toContainEqual(expect.objectContaining({ kind: "text", text: "Done." }));
  expect(facts(chinese.parts)).toContainEqual(expect.objectContaining({ kind: "tool", input: JSON.stringify({ target: "selection" }, null, 2) }));
  expect(facts(chinese.parts)).toContainEqual(expect.objectContaining({ kind: "tool", output: JSON.stringify({ applied: true }, null, 2) }));
  const presentation = JSON.stringify(chinese);
  expect(presentation).not.toMatch(/Document Agent|Model turn|argument characters|chunks|custom_internal_name|document_read/u);
});

it("keeps read, failure and cancellation outcomes on their operation rows without notices", async () => {
  const fixture = createChatFixture();
  fixture.options.responder.respond = async () => {
    for (const status of ["completed", "failed", "cancelled"] as const) {
      fixture.emit({ type: "operation", operation: {
        id: status, documentId: "fixture", toolName: "document_read", status, committed: false, receipts: []
      } });
    }
    return { content: "Read complete." };
  };
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Read document");
  await controller.submit();
  const parts = projectChatMessages(controller.getSnapshot(), "zh-CN")[1]?.parts ?? [];
  expect(facts(parts).filter(part => part.kind === "tool").map(part => part.state)).toEqual(["succeeded", "failed", "cancelled"]);
  expect(parts.some(part => part.kind === "notice")).toBe(false);
  expect(facts(parts).find(part => part.kind === "tool" && part.state === "failed")).not.toHaveProperty("error");
  expect(parts.at(-1)).toMatchObject({ kind: "text", text: "Read complete." });
});

it("retains operation and review positions while later text streams and receipts settle", async () => {
  const fixture = createChatFixture();
  const snapshots: ReturnType<typeof projectChatMessages>[] = [];
  fixture.options.responder.respond = async request => {
    const trace = { id: "call", runId: request.id, kind: "tool-call" as const, operationId: "write", toolName: "document_edit", label: "edit", startedAt: new Date().toISOString() };
    const operation = { id: "write", documentId: "fixture", toolName: "document_edit", committed: false, receipts: [] };
    request.onContentDelta("Before the edit.");
    request.onTrace({ ...trace, status: "running", arguments: { content: "new" } });
    fixture.emit({ type: "operation", operation: { ...operation, status: "running" } });
    fixture.emit({ type: "preview", preview: { id: "review", operationId: "write", documentId: "fixture", capabilityId: "edit", sourceDocumentRevision: "r", sourceDocument: {}, candidateDocument: {}, sourceText: "old", candidateText: "new", formatOnly: false, target: { id: "selection", kind: "selection" } } });
    snapshots.push(projectChatMessages(controller.getSnapshot(), "zh-CN"));
    request.onContentDelta("After the review.");
    fixture.emit({ type: "preview-settled", previewId: "review", decision: "approved" });
    fixture.emit({ type: "operation", operation: { ...operation, status: "completed", committed: true } });
    request.onTrace({ ...trace, status: "succeeded", result: { applied: true } });
    snapshots.push(projectChatMessages(controller.getSnapshot(), "zh-CN"));
    request.onContentDelta(" Continuing below it.");
    return { content: "After the review. Continuing below it." };
  };
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Edit then explain");
  await controller.submit();
  const before = snapshots[0]![1]!.parts!;
  const during = snapshots[1]![1]!.parts!;
  const after = projectChatMessages(controller.getSnapshot(), "zh-CN")[1]!.parts!;
  expect(before.map(part => part.kind)).toEqual(["text", "custom", "custom"]);
  expect(during.map(part => part.kind)).toEqual(["text", "custom", "custom", "text"]);
  expect(after.map(part => part.id)).toEqual(during.map(part => part.id));
  expect(after.slice(0, 3).map(part => part.id)).toEqual(before.map(part => part.id));
  expect(facts(after)[1]).toMatchObject({ input: JSON.stringify({ content: "new" }, null, 2), state: "succeeded" });
  expect(after[2]).toMatchObject({ data: { state: "approved" } });
  expect(after.at(-1)).toMatchObject({ text: "After the review. Continuing below it." });
});

it("keeps repeated calls distinct and retains SDK commits when the tool adapter later fails", async () => {
  const fixture = createChatFixture();
  fixture.options.responder.respond = async request => {
    for (const id of ["first", "second"]) {
      fixture.emit({ type: "operation", operation: { id, documentId: "fixture", toolName: "document_edit", status: "running", committed: false, receipts: [] } });
      const trace = { id, operationId: id, runId: request.id, kind: "tool-call" as const, toolName: "document_edit", label: "edit", status: "running" as const, startedAt: new Date().toISOString(), arguments: { content: id } };
      request.onTrace(trace);
      request.onContentDelta(`${id} explanation.`);
      fixture.emit({ type: "operation", operation: { id, documentId: "fixture", toolName: "document_edit", status: "completed", committed: true, receipts: [] } });
      if (id === "second") request.onTrace({ ...trace, status: "failed" });
    }
    return { content: "second explanation." };
  };
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Two edits");
  await controller.submit();
  const parts = facts(projectChatMessages(controller.getSnapshot(), "en")[1]!.parts);
  expect(parts.map(part => part.kind)).toEqual(["tool", "text", "tool", "text"]);
  expect(parts[0]).toMatchObject({ state: "succeeded", input: JSON.stringify({ content: "first" }, null, 2) });
  expect(parts[2]).toMatchObject({ state: "failed", input: JSON.stringify({ content: "second" }, null, 2) });
  expect(parts[2]?.kind === "tool" && JSON.parse(parts[2].output!)).toMatchObject({ document: { committed: true, status: "completed" } });
});

it("shows how many blocks a transform has finished while it runs", async () => {
  const fixture = createChatFixture();
  let during: ReturnType<typeof projectChatMessages> | undefined;
  fixture.options.responder.respond = async request => {
    const trace = { id: "transform", runId: request.id, kind: "tool-call" as const, operationId: "transform", toolName: "document_transform", label: "transform", startedAt: new Date().toISOString() };
    request.onTrace({ ...trace, status: "running", arguments: { instruction: "translate" } });
    fixture.emit({ type: "operation", operation: { id: "transform", documentId: "fixture", toolName: "document_transform", committed: false, receipts: [], status: "running" } });
    fixture.emit({ type: "progress", operationId: "transform", progress: { summary: "Transformed 3 of 12 blocks.", done: 3, total: 12 } });
    during = projectChatMessages(controller.getSnapshot(), "zh-CN");
    return { content: "done" };
  };
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Translate everything");
  await controller.submit();
  expect(facts(during![1]!.parts).find(part => part.kind === "tool")).toMatchObject({ title: "逐段处理文档", stateLabel: "已处理 3/12" });
});

it("explains an expired view approval without showing raw provider content in either locale", async () => {
  const fixture = createChatFixture({ respond: vi.fn().mockRejectedValue({ code: "stale-view", message: "private response" }) });
  const controller = createAiChatController(fixture.options);
  controller.setDraft("Fill in display order");
  await controller.submit();
  const snapshot = controller.getSnapshot();
  expect(projectChatMessages(snapshot, "zh-CN").at(-1)?.statusText).toContain("个人排序或筛选已更改，本次修改未写入");
  expect(projectChatMessages(snapshot, "en").at(-1)?.statusText).toContain("The personal sort or filter changed");
  await controller.destroy();
});

it("puts a compaction started after the answer below its links", () => {
  const answer = { id: "a", createdAt: "", role: "assistant" as const, content: "Done.", references: [{ key: "k", label: "Title" }],
    parts: [{ id: "t", kind: "content" as const, content: "Done." }, { id: "c", kind: "compaction" as const }] };
  /** @param message - Shown answer. @returns Names or kinds of its parts. */
  const order = (message: typeof answer) => projectChatMessages({ messages: [message], reviews: [], documentEvents: [] }, "zh-CN")[0]!.parts!
    .map(part => part.kind === "custom" ? part.name : part.kind);
  expect(order(answer)).toEqual(["text", "document-references", "compaction"]);
  expect(order({ ...answer, parts: [...answer.parts].reverse() })).toEqual(["compaction", "text", "document-references"]);
});

it("says that it waits for an answer instead of generating", () => {
  /** @param state - Card state. @returns Status under the message. */
  const status = (state: "pending" | "answered") => projectChatMessages({ reviews: [], documentEvents: [], messages: [{ id: "a", createdAt: "", role: "assistant", content: "", pending: true,
    parts: [{ id: "q", kind: "question", questions: [{ title: "Where?" }], state, answers: [] }] }] }, "zh-CN")[0]!.statusText;
  expect(status("pending")).toBe("等待你的回答");
  expect(status("answered")).toBeUndefined();
});
