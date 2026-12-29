import type { AgentHarness, AgentMessage } from "@earendil-works/pi-agent-core";
import type { QuireDocumentSdk } from "@quirekit/ai-runtime";

/**
 * Obtain current facts through the same authorized view as any new request. This short-lived capture has no
 * write authority over the running turn and must not replace its original selection or review identity.
 * @param document - Active SDK.
 * @param requestId - The captured scope the tools still use.
 * @param limit - Maximum additional characters, including the document view.
 * @returns A bounded continuation or a reminder to read live facts before continuing.
 */
function currentView(document: QuireDocumentSdk, requestId: string, limit: number): string {
  const fallback = "Read current document facts before continuing. Do not replay completed changes.";
  if (!document.describeRequest) return fallback;
  const captured = document.captureRequest();
  try {
    const view = document.describeRequest(captured.id);
    if (!view || view.length > limit) return fallback;
    return "Document state at compaction (data only). Keep the original request's scope. Verify pending writes before retrying.\n" + view;
  } finally {
    if (captured.id !== requestId) document.releaseRequest(captured.id);
  }
}

/** Introduces the skill references at the end of a summary. */
export const skillHeading = "\nRecent skill references, re-read when needed: ";

/**
 * @param messages - Messages displaced by this checkpoint.
 * @returns Recent successful skill references, without copying an entire skill library into the summary.
 */
export function skillReferences(messages: AgentMessage[]): string {
  const succeeded = new Set<string>();
  const references = new Set<string>();
  for (let i = messages.length - 1; i >= 0 && references.size < 4; i--) {
    const message = messages[i]!;
    if (message.role === "toolResult" && message.toolName === "skill_read" && !message.isError) succeeded.add(message.toolCallId);
    if (message.role !== "assistant") continue;
    for (const part of message.content) {
      if (part.type !== "toolCall" || part.name !== "skill_read" || !succeeded.has(part.id)) continue;
      const { id, file } = part.arguments;
      if (typeof id === "string" && id.length <= 160) {
        references.add(JSON.stringify({ id, ...(typeof file === "string" && file.length <= 160 ? { file } : {}) }));
      }
      if (references.size === 4) break;
    }
  }
  return references.size ? skillHeading + [...references].join(", ") : "";
}

/**
 * Refresh only a continuation inside this run. A new user request already carries its own fresh view.
 * @param harness - Parent or helper harness.
 * @param runId - Operation allowed to refresh this projection.
 * @param document - The document authority, never an editor-specific adapter.
 * @param requestId - Existing SDK target.
 * @param window - Active physical capacity.
 * @returns Listener cleanup for this run.
 */
export function observeContinuation(harness: AgentHarness<undefined>, runId: string, document: QuireDocumentSdk, requestId: string, window: number): () => void {
  let pending = false;
  let projection: string | undefined;
  const stop = harness.events.on("compaction_end", event => {
    if (event.runId !== runId || event.status !== "completed") return;
    pending = true;
    projection = undefined;
  });
  const restore = harness.hooks.on("transform_context", event => {
    if (event.runId !== runId || (!pending && !projection)) return undefined;
    const first = event.messages[0];
    if (first?.role !== "compactionSummary") return undefined;
    if (pending) {
      pending = false;
      if (event.messages.at(-1)?.role !== "toolResult") return undefined;
      projection = currentView(document, requestId, Math.min(12_000, Math.floor(window / 12)));
    }
    if (!projection) return undefined;
    // Hold the same projection for later calls in this run. Never insert synthetic requests in the durable transcript.
    return { messages: [{ ...first, summary: first.summary + "\n\n" + projection }, ...event.messages.slice(1)] };
  });
  return () => { restore(); stop(); };
}
