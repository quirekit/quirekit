import { whiteboardExtension } from "@quirekit/whiteboard";
import type { WhiteboardDocument } from "@quirekit/whiteboard";
import { downloadWhiteboardFile } from "../ui/download";
import { whiteboardErrorMessage, whiteboardMessages } from "../locale/resolve";
import { createWhiteboardDraftStore } from "./browser";
import { draftIdentity, savedPosition } from "./record";
import { createDraftSession } from "./session";
import type { DraftIdentity, DraftSession, WhiteboardDraftOptions, WhiteboardDraftState, WhiteboardRecoveryHost, WhiteboardRecoveryState } from "./types";

/** @param value - Current checkpoint state. @param locale - Interface locale.
 * @returns Local status, never a claim that the host document has been saved. */
export function whiteboardDraftMessage(value: WhiteboardDraftState | undefined, locale: string): string {
  const text = whiteboardMessages(locale);
  return value?.status === "unavailable" ? text.backupFailed + ": " + whiteboardErrorMessage(value.error,locale,"storageUnavailable")
    : value?.pending ? text.backupPending : value?.savedAt !== undefined ? text.backupSaved : "";
}

/** @param host - Live view, external permission and state sink.
 * @returns A single generation-guarded recovery owner, independent of the rendering framework. */
export function createWhiteboardRecovery(host: WhiteboardRecoveryHost) {
  let mayResume = false;
  let binding: { options: WhiteboardDraftOptions; identity: DraftIdentity; id: string } | undefined;
  let session: DraftSession | undefined, generation = 0, release: (() => void) | undefined, owner: Document | undefined;
  let state: WhiteboardDraftState | undefined, working = false, error: unknown;
  /** @returns Recovery state without drawing data captured from the live view. */
  function snapshot(): WhiteboardRecoveryState {
    return { state, working, error, blocked: working || state?.status === "loading" || (!!state?.candidate && state.status !== "ready") };
  }
  /** @param value - New storage state, if any. */
  function publish(value = state): void {
    state = value;
    host.notify(snapshot());
  }
  /** Capture the last stable input before the drawing runtime is destroyed. */
  function stop(): void {
    generation++; binding = undefined;
    session?.dispose(); session = undefined;
    release?.(); release = undefined; owner = undefined;
  }
  /** @param document - Immutable source. @param drafts - Explicit stable identity. @param mountedOwner - Owner of the actual board.
   * @returns Completion of initial storage inspection. */
  async function start(document: WhiteboardDocument, drafts: WhiteboardDraftOptions | undefined, mountedOwner: Document): Promise<void> {
    stop();
    const ticket = generation;
    mayResume = false;
    owner = mountedOwner; state = undefined; error = undefined; working = false;
    publish(drafts ? { status: "loading" } : undefined);
    if (!drafts) return;
    try {
      const identity = await draftIdentity(document,drafts);
      if (ticket !== generation) return;
      binding = { options: drafts, identity, id: document.id };
      const store = drafts.store ?? createWhiteboardDraftStore(mountedOwner.defaultView!.indexedDB);
      const current = createDraftSession({ ...identity, store,
        capture: () => host.runtime()?.captureDraft() ?? null,
        captureView: () => host.runtime()?.captureView?.(),
        changed: value => { if (ticket === generation) publish(value); },
      });
      session = current;
      /** Page lifecycle checkpoints supplement normal bounded idle writes. */
      function leaving(): void { void current.checkpoint(); }
      /** Capture only on transition out of the visible state. */
      function hidden(): void { if (mountedOwner.visibilityState === "hidden") leaving(); }
      mountedOwner.addEventListener("visibilitychange",hidden);
      mountedOwner.defaultView?.addEventListener("pagehide",leaving);
      release = () => {
        mountedOwner.removeEventListener("visibilitychange",hidden);
        mountedOwner.defaultView?.removeEventListener("pagehide",leaving);
      };
      await current.ready;
    } catch (reason) {
      if (ticket === generation) publish({ status:"unavailable", error:reason });
    }
  }
  /**
   * @param source - Host document, unchanged until the host explicitly saves.
   * @param personal - Standalone board outside shared transports and embedded editors.
   * @returns The initial scene. Loading a local working copy never emits an edit.
   */
  function opening(source: WhiteboardDocument, personal: boolean): WhiteboardDocument {
    mayResume = personal && !!binding && !binding.options.insertion && !host.readOnly();
    const scene = mayResume ? session?.resume() : undefined;
    return scene ? { ...source, scene, preview: null } : source;
  }
  /** Apply a location after the runtime has mounted. A pending draft owns its own page. */
  function restoreView(): void {
    if (!mayResume || !owner || !binding || state?.status !== "ready") return;
    const view = state.candidate ? state.candidate.view : savedPosition(owner.defaultView, binding.identity);
    if (view) host.runtime()?.restoreView?.(view);
  }
  /** @returns Native recovery without publishing to the host. */
  async function restore(): Promise<void> {
    const current = session, runtime = host.runtime(), ticket = generation;
    if (!current || !runtime || host.readOnly() || working || state?.status !== "recovery") return;
    const view = state.candidate?.view;
    working = true; error = undefined; publish();
    try {
      runtime.setReadOnly(false);
      await current.restore(scene => runtime.importScene(JSON.stringify(scene)));
      if (ticket === generation) {
        if (view) runtime.restoreView?.(view);
        host.changed();
      }
    } catch (reason) {
      if (ticket === generation) error = reason;
    } finally {
      if (ticket === generation) {
        working = false; publish();
        runtime.setReadOnly(host.readOnly() || snapshot().blocked);
      }
    }
  }
  /** @returns Whether to reopen the original after an explicit, token-checked discard. */
  async function discard(): Promise<boolean> {
    if (!session || host.readOnly() || working || !state?.candidate) return false;
    const resumed = state.status === "ready";
    const ticket = generation;
    working = true; error = undefined; publish();
    try { return await session.discard() && ticket === generation && resumed; }
    finally { if (ticket === generation) { working = false; publish(); } }
  }
  /** @param locale - Interface language used for the recovery filename. */
  function download(locale: string): void {
    if (!owner || !state?.candidate) return;
    const source = new Blob([JSON.stringify(state.candidate.scene)],{type:"application/json"});
    downloadWhiteboardFile(owner,source,whiteboardMessages(locale).draftFilename + whiteboardExtension(state.candidate.scene));
  }
  /**
   * @param accepted - New baseline if the standalone host is staying in this workspace after a save.
   * @returns Whether the matching checkpoint was cleared. Never remount the canvas to acknowledge a save.
   */
  async function clear(accepted?: WhiteboardDocument): Promise<boolean> {
    if (!session) return true;
    if (snapshot().blocked || (accepted && binding?.id !== accepted.id)) return false;
    const current = session, ticket = generation, result = await current.finish();
    if (ticket !== generation) return false;
    if (!result || !accepted || !owner || !binding) {
      publish(result ? {status:"ready"} : current.state);
      return result;
    }
    // Only the checkpoint changes ownership. The page, camera and undo stack remain live.
    const personal = mayResume;
    const view = personal && host.runtime()?.captureView?.();
    await start(accepted, binding.options, owner);
    if (generation !== ticket + 1 || !binding) return false;
    mayResume = personal;
    if (view) savedPosition(owner.defaultView, binding.identity, view);
    return true;
  }
  return { snapshot, start, opening, restoreView, stop, restore, discard, download, clear,
    /** Invalidate in constant time, without reading the live scene. */
    change() { if (!working && state?.status === "ready") session?.change(); }
  };
}
