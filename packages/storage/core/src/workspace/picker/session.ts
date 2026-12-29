import { StorageError, assertStoragePath, isStorageError, joinStoragePath, storageBaseName } from "../../index.js";
import type { StorageConnectionRecord } from "../../index.js";
import type { StorageBindings, StorageReadValue } from "../state/types.js";
import { createStorageListing } from "../browse/listing.js";
import { createConnectionForm } from "../connect/draft.js";
import type { ConnectionForm } from "../connect/types.js";
import { storageErrorMessage, storageMessages } from "../messages/index.js";
import { selectSaveTarget } from "./target.js";
import type { StoragePickerProps, StorageSelection } from "./types.js";
import type { StoragePickerSession } from "./session/types.js";

/**
 * Creates the state of one picker dialog.
 *
 * @param props - Reactive dialog inputs.
 * @param locale - Current locale.
 * @param confirm - Receives the confirmed place.
 * @param close - Closes the dialog.
 * @param state - Bindings of this dialog.
 * @returns Picker session.
 */
export function createStoragePickerSession(props: StoragePickerProps, locale: StorageReadValue<string>, confirm: (selection: StorageSelection) => void, close: () => void, state: StorageBindings): StoragePickerSession {
  const { workspace } = props;
  const id = state.field<string>();
  const current = state.derive(() => workspace.records.value.find(record => record.id === id.value));
  const plugin = state.derive(() => workspace.plugins.find(item => item.id === current.value?.plugin));
  const form = state.field<ConnectionForm>();
  const selected = state.field<string>();
  const fileName = state.field(props.fileName ?? "");
  const replacing = state.field<StorageSelection>();
  const working = state.field(false);
  const failure = state.field("");
  const abort = new AbortController();

  const listing = createStorageListing(state, options => {
    if (id.value === undefined) throw new StorageError("invalid-config", "No connection is selected.");
    return workspace.open(id.value, options);
  });

  /**
   * Runs one step at a time and shows its failure.
   *
   * @param step - Work to do.
   * @returns Whether it succeeded.
   */
  const run = async (step: () => Promise<void>): Promise<boolean> => {
    if (working.value) return false;
    working.value = true;
    failure.value = "";
    try {
      await step();
      return true;
    } catch (error) {
      if (abort.signal.aborted) return false;
      const refused = isStorageError(error, "unauthenticated") && form.value?.fields.value.some(field => field.type === "secret");
      failure.value = refused ? storageMessages(locale.value).signInRejected : storageErrorMessage(error, locale.value);
      return false;
    } finally {
      working.value = false;
    }
  };
  const show = (path: string, interactive = false): void => {
    selected.value = undefined;
    failure.value = "";
    void listing.show(path, { interactive });
  };
  /** @returns A clean provider choice without carrying another drive's secrets or name across a back action. */
  function newForm(): ConnectionForm {
    const draft = createConnectionForm(state, workspace.plugins, undefined, locale.value);
    if (props.preferredLocations && draft.plugin.value) draft.choose("");
    return draft;
  }
  const enter = (next: string | undefined, path: string, interactive: boolean): void => {
    id.value = next;
    form.value = undefined;
    listing.clear();
    listing.connection.value = undefined;
    if (next === undefined && workspace.records.value.length === 0) form.value = newForm();
    else if (next !== undefined) show(path, interactive);
  };

  const start = async (): Promise<void> => {
    await run(async () => {
      await workspace.load();
      if (abort.signal.aborted) return;
      const records = workspace.records.value;
      const place = props.start ?? workspace.defaultPlace.value;
      const start = records.find(record => record.id === place?.connection);
      enter(start?.id, place?.path ?? "", false);
    });
  };

  const connect = async (active: ConnectionForm): Promise<void> => {
    const record = await workspace.save(active.draft(), { interactive: true, signal: abort.signal });
    if (!abort.signal.aborted) enter(record.id, "", true);
  };
  const confirmFile = async (record: StorageConnectionRecord): Promise<void> => {
    if (props.mode === "open") {
      const entry = listing.entries.value.find(item => item.path === selected.value);
      if (entry === undefined) return;
      confirm({ record, path: entry.path, entry, condition: entry.version === undefined ? { type: "overwrite" } : { type: "unchanged", version: entry.version } });
      return;
    }
    const selection = await selectSaveTarget({ workspace, record, folder: listing.path.value, name: fileName.value, accept: props.accept ?? [], signal: abort.signal });
    if (abort.signal.aborted) return;
    fileName.value = storageBaseName(selection.path);
    if (selection.entry === undefined) confirm(selection);
    else replacing.value = selection;
  };

  const isDefault = state.derive(() => {
    if (workspace.setDefaultPlace === undefined || listing.connection.value?.capabilities.readOnly === true) return undefined;
    const place = workspace.defaultPlace.value;
    return place?.connection === id.value && place?.path === listing.path.value;
  });
  const canToggleDefault = state.derive(() => isDefault.value === true
    || (isDefault.value === false && listing.connection.value !== undefined && listing.error.value === undefined));

  return {
    start,
    dispose: () => { abort.abort(); listing.clear(); },
    current, plugin, listing, form, selected, fileName, replacing, working, failure, show,
    ready: state.derive(() => form.value !== undefined ? form.value.complete.value
      : current.value !== undefined && listing.error.value === undefined && listing.connection.value !== undefined
        && (props.mode === "open" ? selected.value !== undefined : fileName.value.trim() !== "" && !listing.connection.value.capabilities.readOnly)),
    isDefault, canToggleDefault,
    toggleDefault: async () => {
      const connection = id.value;
      if (connection === undefined || !canToggleDefault.value) return;
      const place = isDefault.value ? undefined : { connection, path: listing.path.value };
      await run(async () => workspace.setDefaultPlace?.(place));
    },
    choose: next => enter(next, "", true),
    pick: path => {
      selected.value = path;
      const entry = listing.entries.value.find(item => item.path === path);
      if (props.mode === "save" && entry !== undefined) fileName.value = entry.name;
    },
    chooseLocation: async next => {
      const draft = form.value;
      const provider = workspace.plugins.find(item => item.id === next);
      if (!draft || draft.record || working.value || !provider || provider.isAvailable?.() === false) return;
      failure.value = "";
      if (!props.quickLocations?.[next] || provider.fields.length || provider.storedSecrets?.length) {
        draft.choose(next);
        return;
      }
      // A device location has only one directory. Keep the existing ID and any name set in Settings.
      const saved = workspace.records.value.find(record => record.plugin === next);
      if (saved) return enter(saved.id, "", true);
      const location = newForm();
      location.choose(next);
      await run(() => connect(location));
    },
    add: () => {
      failure.value = "";
      form.value = newForm();
    },
    edit: () => {
      failure.value = "";
      form.value = createConnectionForm(state, workspace.plugins, current.value, locale.value, listing.error.value?.code !== "unauthenticated");
    },
    back: () => {
      failure.value = "";
      if (props.preferredLocations && !form.value?.record && form.value?.plugin.value) form.value = newForm();
      else if (workspace.records.value.length === 0) close();
      else form.value = undefined;
    },
    remove: async () => {
      const record = form.value?.record;
      if (record !== undefined) await run(async () => {
        await workspace.remove(record.id);
        enter(undefined, "", false);
      });
    },
    createFolder: async name => {
      const folder = name.trim();
      return run(async () => {
        if (id.value === undefined || folder === "") return;
        if (folder.includes("/")) throw new StorageError("invalid-path", "A folder name cannot contain a slash.");
        const path = assertStoragePath(joinStoragePath(listing.path.value, folder), false);
        const connection = await workspace.open(id.value, { signal: abort.signal });
        await connection.createDirectory(path, { signal: abort.signal });
        show(path);
      });
    },
    submit: async () => {
      const record = current.value;
      await run(async () => {
        if (form.value !== undefined) await connect(form.value);
        else if (record !== undefined) await confirmFile(record).catch((error: unknown) => {
          // Expired access is repaired in the file list, where the matching action is shown.
          if (isStorageError(error, "unauthenticated")) listing.clear();
          throw error;
        });
      });
    }
  };
}
