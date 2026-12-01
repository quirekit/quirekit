import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../document-sdk/error";
import { copyDocumentJson } from "../document-sdk/json";
import type { QuireDocumentSdkEnginePreviews } from "../document-sdk/shell";
import type { QuireDocumentChange, QuireDocumentEvent } from "../document-sdk/types";
import type { QuireAiToolWriteAuthorizationRequest, QuireAiToolWriteReceipt } from "../tool-host";
import type { QuireAiSlidesDocument, QuireAiSlidesStep, QuireAiSlidesStepOutcome, QuireAiSlidesWriteDecision } from "./types";

/** Writes of one request awaiting review. */
interface Recorded {
  /** View before the first write. */
  readonly before: string;
  /** Changes named for people. */
  readonly changes: QuireDocumentChange[];
}

/** Request recorder shared by the writer and the review store. */
export interface QuireAiSlidesRecorder {
  /** @param requestId - Request. @param view - Renders the deck view now. */
  start(requestId: string, view: () => string): void;
  /** @param requestId - Request. @param changes - Changes its write made. */
  note(requestId: string, changes: readonly QuireDocumentChange[]): void;
  /** @param requestId - Request. @returns Its record. */
  take(requestId: string): Recorded | undefined;
}

/** @returns An empty recorder. */
export function createQuireAiSlidesRecorder(): QuireAiSlidesRecorder {
  const records = new Map<string, Recorded>();
  return {
    start(requestId, view) {
      if (!records.has(requestId)) records.set(requestId, { before: view(), changes: [] });
    },
    note(requestId, changes) { records.get(requestId)?.changes.push(...changes); },
    take(requestId) {
      const record = records.get(requestId);
      records.delete(requestId);
      return record;
    }
  };
}

/** Writes of one slides SDK, under the application's policy. */
export interface QuireAiSlidesWriter {
  /**
   * Applies steps as one transaction after the policy allows it, recording them for review when asked.
   * @param steps - Steps with the changes they make for people.
   * @param write - Request and operation.
   * @param view - Renders the deck view, for the review's before state.
   * @returns One outcome per step.
   */
  write(steps: readonly { readonly step: QuireAiSlidesStep; readonly change: QuireDocumentChange }[],
    write: { readonly requestId: string | null; readonly operationId: string }, view: () => string): readonly QuireAiSlidesStepOutcome[];
}

/**
 * Creates the writer.
 * @param options - Port, recorder, policy and receipt sink.
 * @returns Writer.
 */
export function createQuireAiSlidesWriter(options: {
  /** Slide document port. */
  readonly document: QuireAiSlidesDocument;
  /** Request recorder. */
  readonly recorder: QuireAiSlidesRecorder;
  /** Checkpoints taken before each reviewed request's first write. */
  readonly checkpoints: Map<string, unknown>;
  /** Application write policy; default allowed without review. */
  readonly authorizeWrite?: ((request: QuireAiToolWriteAuthorizationRequest) => QuireAiSlidesWriteDecision) | undefined;
  /** Receives one receipt per commit. */
  readonly receipt: (receipt: QuireAiToolWriteReceipt) => void;
}): QuireAiSlidesWriter {
  return {
    write(steps, write, view) {
      const { document } = options;
      if (!document.isEditable()) throw new QuireDocumentSdkError("read-only", "The document is read-only.");
      const capabilityId = "quire.ai.document-edit";
      const target = { kind: "document-blocks", id: capabilityId };
      const decision = options.authorizeWrite?.({ toolCallId: write.operationId, capabilityId, target }) ?? { allowed: true, review: false };
      if (!decision.allowed) throw new QuireDocumentSdkError("permission-denied", decision.reason ?? "Writing is not allowed.");
      // A call that only records plans beside the slides changes nothing people would review.
      const commands = document.commands();
      const planning = steps.every(item => item.step.kind === "command" && commands.get(item.step.name)?.planning === true);
      const reviewed = decision.review === true && write.requestId !== null && !planning;
      // The checkpoint is taken before the request's first write, so taking the request back restores exactly that deck.
      if (reviewed && !options.checkpoints.has(write.requestId!)) {
        options.checkpoints.set(write.requestId!, document.checkpoint());
        options.recorder.start(write.requestId!, view);
      }
      const sourceDocumentRevision = document.revision();
      const outcomes = document.apply(steps.map(item => item.step), { requestId: write.requestId, operationId: write.operationId });
      const changed = outcomes.some(outcome => outcome.ok && outcome.changed);
      if (changed) {
        if (reviewed) options.recorder.note(write.requestId!, steps.filter((_, index) => { const outcome = outcomes[index]; return outcome?.ok === true && outcome.changed; }).map(item => item.change));
        options.receipt({ toolCallId: write.operationId, capabilityId, mode: "direct", target, sourceDocumentRevision, documentRevision: document.revision() });
      }
      return outcomes;
    }
  };
}

/**
 * Creates the review store: one review per request that wrote under review; approving keeps the
 * changes, rejecting takes them back as one undo step.
 * @param document - Slide document port.
 * @param documentId - Application document identity.
 * @param recorder - Request recorder.
 * @param checkpoints - Checkpoints by request.
 * @param view - Renders the deck view now.
 * @param emit - Fact publisher.
 * @returns Review store of the SDK engine.
 */
export function createQuireAiSlidesPreviews(document: QuireAiSlidesDocument, documentId: string, recorder: QuireAiSlidesRecorder,
  checkpoints: Map<string, unknown>, view: () => string, emit: (event: QuireDocumentEvent) => void): QuireDocumentSdkEnginePreviews {
  const pending = new Map<string, (decision: "approved" | "rejected" | "cancelled") => void>();
  return {
    present(requestId) {
      const record = recorder.take(requestId);
      const checkpoint = checkpoints.get(requestId);
      checkpoints.delete(requestId);
      if (record === undefined || record.changes.length === 0) return false;
      const written = document.checkpoint();
      const candidate = view();
      const preview = copyDocumentJson({
        id: uuidv4(), operationId: requestId, documentId, capabilityId: "quire.ai.request-review", target: { kind: "request", id: requestId },
        sourceDocumentRevision: "", sourceDocument: record.before, candidateDocument: candidate, sourceText: record.before, candidateText: candidate,
        formatOnly: false, sourceView: record.before, candidateView: candidate, changes: record.changes
      });
      pending.set(preview.id, decision => {
        if (!pending.delete(preview.id)) return;
        if (decision !== "rejected") {
          emit({ type: "preview-settled", previewId: preview.id, decision });
          return;
        }
        void document.revert(checkpoint, written).then(
          reverted => emit({ type: "preview-settled", previewId: preview.id, decision: reverted ? "rejected" : "cancelled" }),
          () => emit({ type: "preview-settled", previewId: preview.id, decision: "cancelled" })
        );
      });
      emit({ type: "preview", preview });
      return true;
    },
    decide(id, decision) {
      if (decision !== "approved" && decision !== "rejected") return false;
      const settle = pending.get(id);
      if (settle === undefined) return false;
      settle(decision);
      return true;
    },
    destroy() { for (const settle of pending.values()) settle("cancelled"); }
  };
}
