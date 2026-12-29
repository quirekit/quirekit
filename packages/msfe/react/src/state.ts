import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { ReactEditorSource, ReactStateSelector } from "./types";

/** @param state - Accepted immutable state. @returns The same state without a copy. */
function identity(state: MsfeEditor["state"]) {
  return state;
}

/** No subscription exists before mount or after disposal. */
function noop(): void {}

/**
 * @param editor - Editor owned by the host.
 * @returns The latest accepted state, or undefined while the editor is unavailable.
 */
export function useMsfeState(editor: ReactEditorSource): MsfeEditor["state"] | undefined;
/**
 * @param editor - Editor owned by the host.
 * @param selector - Pure bounded projection and optional equality for immutable results.
 * @returns The selected value, or undefined while the editor is unavailable.
 */
export function useMsfeState<T>(editor: ReactEditorSource, selector: ReactStateSelector<T>): T | undefined;
/**
 * @param editor - Editor to observe for this render.
 * @param selector - Projection to read from accepted snapshots.
 * @returns The last distinct selected snapshot.
 */
export function useMsfeState(editor: ReactEditorSource, selector?: ReactStateSelector<unknown>): unknown {
  const select = selector?.select ?? identity;
  const equal = selector?.equal ?? Object.is;
  const snapshot = useMemo(() => {
    // Repeated reads must return the same reference, even for object projections.
    // Keep this cache local to the current editor and projection.
    let last: { state: MsfeEditor["state"]; value: unknown } | undefined;
    return () => {
      if (!editor || editor.scope.disposed) {
        last = undefined;
        return undefined;
      }
      const state = editor.state;
      if (last?.state === state) return last.value;
      const value = select(state);
      last = { state, value: last && equal(last.value, value) ? last.value : value };
      return last.value;
    };
  }, [editor, select, equal]);
  const subscribe = useCallback((notify: () => void) => {
    if (!editor || editor.scope.disposed) return noop;
    const detach = editor.subscribeState({ select: identity, change: notify });
    // React may unmount first. Only editor disposal invalidates a live consumer.
    return editor.scope.own(() => {
      detach();
      if (editor.scope.disposed) notify();
    });
  }, [editor]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
