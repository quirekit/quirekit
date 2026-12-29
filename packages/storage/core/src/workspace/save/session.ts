import { isStorageError } from "../../index.js";
import { storageErrorMessage } from "../messages/index.js";
import { selectSaveTarget } from "../picker/target.js";
import type { StorageSelection } from "../picker/types.js";
import type { StorageBindings } from "../state/types.js";
import type { StorageSaveProps } from "./types.js";

/**
 * Owns one quick save until the host accepts, dismisses, or replaces it.
 * @param props - Current workspace and destination, stable for the dialog lifetime.
 * @param select - Publish only a new file or the exact inspected version the user confirmed.
 * @param browse - Carry the draft name into the full picker, including when access must be renewed.
 * @param state - Framework bindings for form fields and computed values.
 * @returns Form values, destination checks and explicit confirmation actions.
 */
export function createStorageSaveSession(props: StorageSaveProps, select: (value: StorageSelection) => unknown,
  browse: (name: string) => void, state: StorageBindings) {
  const name = state.field(props.fileName ?? ""), working = state.field(false), failure = state.field("");
  const replacing = state.field<StorageSelection>();
  const controller = new AbortController(), {signal} = controller;
  const record = state.derive(() => props.workspace.records.value.find(item => item.id === props.place.connection));
  const location = state.derive(() => [record.value?.label, ...props.place.path.split("/")].filter(Boolean).join(" / "));
  const locked = state.derive(() => working.value || !!props.busy || signal.aborted);

  /** @param action - Inspection or confirmed publication. @returns Completion without stale callbacks after dismissal. */
  async function run(action: () => Promise<void>): Promise<void> {
    if (locked.value) return;
    working.value = true;
    failure.value = "";
    try { await action(); }
    catch (reason) {
      if (!signal.aborted) failure.value = storageErrorMessage(reason, props.locale ?? "en");
    } finally { working.value = false; }
  }

  /** @returns Inspection result, subject to explicit user confirmation for an existing file. */
  async function submit(): Promise<void> {
    const target = record.value, entered = name.value;
    if (locked.value || !entered.trim() || replacing.value) return;
    if (!target) return browse(entered);
    await run(async () => {
      let selection: StorageSelection;
      try {
        selection = await selectSaveTarget({workspace:props.workspace, record:target, folder:props.place.path,
          name:entered, accept:props.accept ?? [], signal});
      } catch (reason) {
        if (!signal.aborted && isStorageError(reason,"unauthenticated")) return browse(entered);
        throw reason;
      }
      if (signal.aborted) return;
      if (selection.entry) replacing.value = selection;
      else await select(selection);
    });
  }

  /** @returns Publication of the inspected target, without re-reading a possibly newer version. */
  async function replace(): Promise<void> {
    const selection = replacing.value;
    if (!selection || locked.value) return;
    replacing.value = undefined;
    await run(async () => { await select(selection); });
  }

  return {name, working, failure, replacing, locked, location, submit, replace, dispose:() => controller.abort()};
}
