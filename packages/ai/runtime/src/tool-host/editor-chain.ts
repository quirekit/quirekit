import {
  QUIRE_TRANSACTION_ORIGIN_META_KEY,
  type QuireEditor
} from "@quirekit/core";
import type { Node, Transaction } from "@quirekit/pm";
import type { QuireAiToolWriteContext } from "./types";

/** Native request identity shared by direct and tracked command chains. */
export const executionMeta = "quirekit:ai-execution";
const WORD_REVISION_TRANSACTION_META_KEY = "quirekit:word-revision";

/**
 * @param transaction - A transaction a tracked command applied.
 * @returns Whether the revision system applied part of it without a record, as the standard has no markup for it.
 */
export function isQuireAiUntrackedTransaction(transaction: Transaction): boolean {
  const meta = transaction.getMeta(WORD_REVISION_TRANSACTION_META_KEY) as { readonly aiUntracked?: unknown } | undefined;
  return meta?.aiUntracked === true;
}

/** @param transaction - A refused tracked write. @returns Kinds of content the revision system said it cannot record. */
export function readQuireAiUnrecorded(transaction: Transaction): readonly string[] {
  const meta = transaction.getMeta(WORD_REVISION_TRANSACTION_META_KEY) as { readonly aiUnrecorded?: unknown } | undefined;
  return Array.isArray(meta?.aiUnrecorded) ? meta.aiUnrecorded.filter((kind): kind is string => typeof kind === "string") : [];
}

/** Each editor's last document change: the request that wrote it, and the document after it. */
const lastWrites = new WeakMap<QuireEditor, { readonly executionId: string | undefined; readonly doc: Node }>();

/**
 * Follows the editor's document changes, so a later write of one request knows nothing else changed since its last.
 * @param editor - Canonical mounted editor.
 */
function followWrites(editor: QuireEditor): void {
  if (lastWrites.has(editor)) return;
  lastWrites.set(editor, { executionId: undefined, doc: editor.state.doc });
  editor.on("transaction", (({ transaction }: { transaction: Transaction }) => {
    if (!transaction.docChanged) return;
    const executionId = transaction.getMeta(executionMeta) as string | undefined
      ?? (transaction.getMeta("appendedTransaction") as Transaction | undefined)?.getMeta(executionMeta) as string | undefined;
    lastWrites.set(editor, { executionId, doc: editor.state.doc });
  }) as never);
}

/**
 * Starts the canonical editor chain with exact AI write provenance.
 *
 * This helper only sets transaction metadata on the existing editor chain. It
 * does not select, wrap, dispatch, or reimplement any editor command.
 *
 * @param editor - Canonical mounted editor.
 * @param context - Host-authorized direct or tracked write provenance.
 * @returns The existing editor chain ready for a feature-owned command.
 */
export function createQuireAiEditorChain(
  editor: QuireEditor,
  context: QuireAiToolWriteContext
): ReturnType<QuireEditor["chain"]> {
  const chain = editor.chain().setMeta(
    QUIRE_TRANSACTION_ORIGIN_META_KEY,
    context.mode === "tracked" ? "ai" : "direct"
  );
  if (context.executionId) {
    chain.setMeta(executionMeta, context.executionId);
    followWrites(editor);
    const last = lastWrites.get(editor)!;
    // Every write of one request is one undo, when nothing else changed the document in between.
    if (last.executionId === context.executionId && last.doc === editor.state.doc) {
      chain.command(({ tr }) => { tr.setMeta("appendedTransaction", tr); return true; });
    }
  }
  if (context.mode === "direct") return chain;
  const reviewer = context.reviewer;
  if (reviewer === null) {
    throw new TypeError("Tracked AI commands require a reviewer identity.");
  }
  return chain.setMeta(WORD_REVISION_TRANSACTION_META_KEY, {
    aiTrackedApply: true,
    aiExecutionId: context.executionId ?? context.toolCallId,
    aiOperationId: context.toolCallId,
    aiReviewer: {
      reviewerId: reviewer.id,
      reviewerName: reviewer.name
    }
  });
}
