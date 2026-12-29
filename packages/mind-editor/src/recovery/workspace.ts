import type { MindMapContentUpdate, MindMapDocument } from "@quirekit/mind-map";
import type { MindMapEditor } from "@quirekit/mind-map-simple";
import { createMindMapRecoveryStore } from "./browser";
import { MindMapRecoveryError } from "./errors";
import { mindMapRecoveryIdentity } from "./record";
import { createMindMapRecoverySession } from "./session";
import type { MindEditorRecoveryOptions, MindMapRecoveryRecord, MindMapRecoverySession, MindMapRecoveryState } from "./types";
import type { MindEditorDrafts } from "../runtime/drafts/types";

/** @param pending - Confirmed checkpoint fields, before mounting a panel.
 * @returns The editor for the first recoverable draft. A plain document leaves the sidebar untouched. */
export function mindRestoredPanel(pending: MindMapContentUpdate): "details" | "annotations" | undefined {
  return pending.details?.length ? "details" : pending.annotations?.length ? "annotations" : undefined;
}

/** @param state - The current storage admission status. @returns Whether host writes are suspended. */
export function mindRecoveryPending(state: MindMapRecoveryState): boolean {
  return ["loading", "recovery", "conflict"].includes(state.status);
}

/**
 * @param report - Public failure sink for the active editor.
 * @param writable - Latest host permission.
 * @param publish - Low-frequency storage admission changes.
 * @param restored - Reconcile selection and panels after restoring source and pending fields.
 * @returns Optional local persistence independent of host commit.
 */
export function createMindEditorRecovery(report: (error: unknown) => void, writable: () => boolean,
  publish: (value: MindMapRecoveryState) => void, restored: (panel: ReturnType<typeof mindRestoredPanel>) => void) {
  let session: MindMapRecoverySession | undefined, generation = 0, cleanup: (() => void) | undefined;
  let current: MindMapEditor | undefined, fields: MindEditorDrafts | undefined;
  /** Captures stable input before its runtime is destroyed, then releases page ownership. */
  function detach(): void { generation++; session?.dispose(); session = undefined; cleanup?.(); cleanup = undefined; current = undefined; fields = undefined; }
  /** @param editor - Raw adapter, not its field-flushing wrapper. @param drafts - Independent property drafts.
   * @param source - Initial host authority. @param title - Initial host title. @param options - Explicit stable scope.
   * @param owner - Mounted browser document. @param admitted - Same workspace after an explicit host save, preserving live input.
   * @returns Storage admission, without committing or reading source on input. */
  async function begin(editor: MindMapEditor, drafts: MindEditorDrafts, source: MindMapDocument, title: string, options: MindEditorRecoveryOptions | undefined, owner: Document, admitted = false): Promise<void> {
    const ticket = generation; current = editor; fields = drafts;
    publish({ status: options && !admitted ? "loading" : "ready" });
    if (!options) return;
    try {
      const identity = await mindMapRecoveryIdentity(source, title, options);
      if (ticket !== generation) return;
      const factory = owner.defaultView?.indexedDB;
      if (!options.store && !factory) throw new MindMapRecoveryError("draftStorage");
      const next = createMindMapRecoverySession({ ...identity, store: options.store ?? createMindMapRecoveryStore(factory!),
        /** @returns Stable source and literal form fields, never flushing input or history. */
        capture() {
          const document = editor.captureDraft();
          return document ? { document, pending: drafts.snapshot(), selectedId: editor.getState().selectedId } : null;
        },
        /** @param value - Small infrequent storage state. */
        changed(value) {
          if (ticket !== generation) return;
          publish(value);
          if (value.status === "unavailable") report(value.error instanceof MindMapRecoveryError ? value.error : new MindMapRecoveryError("draftStorage"));
        },
      });
      session = next;
      /** Requests passive checkpoint at browser lifecycle boundaries. */
      function checkpoint(): void { if (owner.hidden) void next.checkpoint(); }
      /** Requests the final stable source before navigation removes the live input. */
      function pagehide(): void { void next.checkpoint(true); }
      owner.addEventListener("visibilitychange", checkpoint); owner.defaultView?.addEventListener("pagehide", pagehide);
      cleanup = () => { owner.removeEventListener("visibilitychange", checkpoint); owner.defaultView?.removeEventListener("pagehide", pagehide); };
      await next.ready;
    } catch (error) { if (ticket === generation) { publish({ status: "unavailable", error }); report(error); } }
  }
  return {
    begin, detach,
    /**
     * Resolve live permissions after asynchronous storage admission. Only the initial
     * editable mount needs a selection. Saving or restoring must retain the user's topic.
     * @param rootId - Root in the document that just mounted.
     */
    finishMount(rootId: string): void {
      const editor = current;
      if (!editor) return;
      const locked = !writable() || !!session && mindRecoveryPending(session.state);
      if (editor.getState().readOnly !== locked) editor.setReadOnly(locked);
      if (!locked) editor.select(rootId, false);
    },
    /** Marks source/field invalidation without reading either. */ change() { session?.change(); },
    /** @returns Removal after explicit host success/cancel, or true when no persistence was enabled. */ finish: () => session?.finish() ?? Promise.resolve(true),
    /** @returns Independent workspace restoration; host permissions remain authoritative. */
    async restore(): Promise<void> {
      const editor = current, drafts = fields, ticket = generation;
      if (!editor || !drafts || !session) return;
      if (!writable()) throw new Error("文档已变为只读，当前草稿未提交。");
      // The recovery modal froze authoring. Temporarily admit only this explicit
      // replacement; reactive permission reconciliation resumes after the decision.
      let panel: ReturnType<typeof mindRestoredPanel>;
      editor.setReadOnly(false);
      try {
        await session.restore(async checkpoint => {
          await editor.replaceDocument(checkpoint.document);
          if (ticket !== generation) return;
          drafts.hydrate(checkpoint.pending);
          panel = mindRestoredPanel(checkpoint.pending);
          const id = checkpoint.pending.details?.[0]?.ids[0] ?? checkpoint.selectedId;
          if (id) await editor.reveal(id, false);
          await editor.fit();
        });
        if (ticket === generation) restored(panel);
      } finally { if (ticket === generation && session && mindRecoveryPending(session.state)) editor.setReadOnly(true); }
    },
    /** @returns Explicit candidate removal; a failed comparison retains the other page's record. */ discard: () => session?.discard() ?? Promise.resolve(false),
  };
}

/** @param record - Unmodified local backup. @param owner - Host browser document. */
export function downloadMindRecovery(record: MindMapRecoveryRecord, owner: Document): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
  const anchor = owner.createElement("a"); anchor.href = url; anchor.download = "mind-map.mind-draft.json";
  try { anchor.click(); } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
}
