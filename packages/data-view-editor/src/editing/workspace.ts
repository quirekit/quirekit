import { v4 as uuidv4 } from "uuid";
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { createDataViewDraft, type DataOperation, type DataSet, type DataView, type DataViewSave, type DataViewMutationOptions } from "@quirekit/data-view";
import { readDataViewSnapshot } from "../controls/snapshot";
import type { DataViewWorkspaceProps } from "../types";

/** Owns one local task and a cancellable external read, never document persistence.
 * @param props - Source and host capabilities captured on mount.
 * @returns Reactive state and atomic authoring actions.
 */
export function useDataViewWorkspace(props: DataViewWorkspaceProps) {
  const draft = createDataViewDraft(props.value), value = shallowRef(draft.read());
  const activeId = ref(value.value.defaultViewId), error = ref(""), loading = ref(false), revision = ref(0);
  const external = shallowRef<DataSet | null>(null), controller = new AbortController();
  const unsupported = ref(false);
  const data = computed(() => value.value.source.kind === "inline" ? value.value.source.dataset : external.value);
  const view = computed(() => value.value.views.find(item => item.id === activeId.value) ?? value.value.views[0]!);
  const writable = computed(() => !props.readOnly && !props.busy && value.value.source.kind === "inline");
  const canUndo = computed(() => { revision.value; return draft.canUndo; });
  const canRedo = computed(() => { revision.value; return draft.canRedo; });
  /** @param failure - Validation or provider failure. */
  function report(failure: unknown): void { error.value = failure instanceof Error ? failure.message : String(failure); }
  /** @param action - Atomic local change. @returns Whether the draft accepted the operation. */
  function change(action: () => void): boolean {
    if (props.readOnly || props.busy) return false;
    try { action(); value.value = draft.read(); revision.value++; error.value = ""; return true; } catch (failure) { report(failure); return false; }
  }
  /** @param operations - Complete inline mutation batch. @param options - Same-step view changes. @returns Whether the canonical draft accepted the change. */
  function apply(operations: readonly DataOperation[], options?: DataViewMutationOptions): boolean {
    if (!writable.value || !data.value) return false;
    return change(() => draft.apply(operations, {baseRevision: data.value!.revision, revision: uuidv4()}, options));
  }
  /** @param next - Authored view configuration. */
  function replaceView(next: DataView): void { change(() => draft.replaceView(next)); }
  /** Restores one local state. */
  function undo(): void { change(() => { draft.undo(); }); }
  /** Restores one undone local state. */
  function redo(): void { change(() => { draft.redo(); }); }
  /** @returns Exact source precondition and complete embed. */
  function prepare(): DataViewSave { const save = draft.prepare(); return {...save, value: {...save.value, defaultViewId: activeId.value}}; }
  onMounted(async () => {
    if (value.value.source.kind === "inline") return;
    if (!props.provider) return;
    loading.value = true;
    try {
      const snapshot = await readDataViewSnapshot(value.value, props.provider, controller.signal);
      if (controller.signal.aborted) return;
      unsupported.value = !snapshot;
      external.value = snapshot;
    } catch (failure) { if (!controller.signal.aborted) report(failure); }
    finally { loading.value = false; }
  });
  onBeforeUnmount(() => { controller.abort(); draft.dispose(); external.value = null; });
  return {value, activeId, data, view, writable, canUndo, canRedo, error, loading, unsupported, report, apply, replaceView, undo, redo, prepare};
}
