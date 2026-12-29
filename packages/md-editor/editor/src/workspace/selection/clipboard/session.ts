import type { MsfeEditor } from "@quirekit/msfe-core";
import { selectionActionsEffect } from "../../../presentation/mobile/actions";
import { captureMobileClipboard } from "./intent";
import { readMobileClipboard, writeMobileClipboard } from "./platform";
import type { MobileClipboardIntent, MobileClipboardResult, MobileClipboardState } from "./types";

/**
 * Track one explicit clipboard action and its optional manual paste fallback, without serializing the document.
 * @param editor - Active source owner, read again after a remount.
 * @param enabled - Current interaction policy.
 * @param publish - Report only changed controls.
 * @returns Commands, invalidation and teardown for the owning framework.
 */
export function createMobileClipboard(editor: () => MsfeEditor, enabled: () => boolean, publish: (next: MobileClipboardState) => void) {
  let state: MobileClipboardState = {busy:false, fallback:false, error:""};
  /** @param patch - Requested transition. */
  function update(patch: Partial<MobileClipboardState>): void {
    if (Object.keys(patch).every(key => state[key as keyof MobileClipboardState] === patch[key as keyof MobileClipboardState])) return;
    state = { ...state, ...patch };
    publish(state);
  }
  let active: MobileClipboardIntent | null = null;
  /** Drops stale completions and releases the one source anchor before abort callbacks run. */
  function cancel(): void {
    const previous = active; active = null; update({busy:false, fallback:false}); previous?.release();
  }
  /** @param visible - Explicit menu intent, with no source, focus or history change. */
  function show(visible: boolean): void { editor().updateViewState({ effects: [selectionActionsEffect.of(visible)] }); }
  /** @param result - Outcome for an intent proven current immediately before this call. */
  function feedback(result: MobileClipboardResult): void {
    if (result === "conflict") { cancel(); return; }
    if (result === "accepted") { cancel(); show(false); return; }
    update({error:result});
    if (!state.fallback) { cancel(); show(true); }
  }
  /** @param text - Dedicated fallback draft or just-read system text. */
  function paste(text: string): void {
    if (!active?.current()) { cancel(); return; }
    feedback(active.paste(text));
  }
  /** @param action - A single explicit Toolbar activation. @returns Completion or admission of the manual paste form. */
  async function execute(action: string): Promise<void> {
    if (!enabled() || state.busy || state.fallback || !["copy", "cut", "paste"].includes(action)) return;
    if (action !== "copy" && (editor().state.readOnly || editor().mode === "locked")) return;
    cancel(); update({error:""});
    const owner = editor(), intent = captureMobileClipboard(owner);
    if (!intent.current()) { intent.release(); return; }
    active = intent; update({busy:true}); show(false);
    if (action === "paste") {
      let text: string;
      try { text = await readMobileClipboard(owner.element.ownerDocument); }
      catch {
        if (active === intent && intent.current()) { update({busy:false, fallback:true}); }
        else if (active === intent) cancel();
        return;
      }
      if (active !== intent) return;
      update({busy:false}); paste(text);
    } else {
      const result = await intent.copy(action === "cut", source => writeMobileClipboard(owner.element.ownerDocument, source));
      if (active !== intent) return;
      update({busy:false}); feedback(result);
    }
  }
  /** @param sourceChanged - The document, selection or editing policy changed. */
  function validate(sourceChanged: boolean): void {
    if (sourceChanged && state.error) update({error:""});
    if (!enabled() || active && !active.current()) {
      if (state.error) update({error:""});
      if (active) cancel();
    }
  }
  return { execute, paste, cancel, validate };
}
