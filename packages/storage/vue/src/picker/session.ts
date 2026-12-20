import { computed, onMounted, onScopeDispose, ref, shallowRef } from "vue";
import type { ComputedRef, Ref, ShallowRef } from "vue";
import { StorageError, assertStoragePath, isStorageError, joinStoragePath } from "@quirekit/storage";
import type { StorageConnectionRecord, StoragePlugin } from "@quirekit/storage";
import { useStorageListing } from "../browse/listing.js";
import type { StorageListing } from "../browse/listing.js";
import { createConnectionForm } from "../connect/draft.js";
import type { ConnectionForm } from "../connect/draft.js";
import { storageErrorMessage, storageMessages } from "../messages/index.js";
import { completeFileName, inspectSaveTarget } from "./target.js";
import type { StoragePickerProps, StorageSelection } from "./types.js";

/** State and actions of one picker dialog. */
export interface StoragePickerSession {
  /** Connection being browsed. */
  readonly current: ComputedRef<StorageConnectionRecord | undefined>;
  /** Storage kind of the current connection. */
  readonly plugin: ComputedRef<StoragePlugin | undefined>;
  /** Folder contents. */
  readonly listing: StorageListing;
  /** Open connection form, or undefined while browsing. */
  readonly form: ShallowRef<ConnectionForm | undefined>;
  /** Chosen file. */
  readonly selected: Ref<string | undefined>;
  /** Name while saving. */
  readonly fileName: Ref<string>;
  /** Existing file waiting for the user's confirmation. */
  readonly replacing: ShallowRef<StorageSelection | undefined>;
  /** Whether a step of this dialog is running. */
  readonly working: Ref<boolean>;
  /** Failure of the last step. */
  readonly failure: Ref<string>;
  /** Whether the main action can run. */
  readonly ready: ComputedRef<boolean>;
  /** @param id - Connection chosen by the user. */
  choose(id: string): void;
  /**
   * @param path - Folder to show.
   * @param interactive - Whether a permission prompt may open.
   */
  show(path: string, interactive?: boolean): void;
  /** @param path - File chosen in the list. */
  pick(path: string | undefined): void;
  /** Opens the form for a new connection. */
  add(): void;
  /** Opens the form for the current connection. */
  edit(): void;
  /** Leaves the form; without any connection the dialog closes. */
  back(): void;
  /** Removes the connection shown in the form. */
  remove(): Promise<void>;
  /** @param name - Folder to create in the current one. @returns Whether it exists now. */
  createFolder(name: string): Promise<boolean>;
  /** Runs the main action: stores the connection, or confirms the file. */
  submit(): Promise<void>;
}

/**
 * Creates the state of one picker dialog.
 *
 * @param props - Reactive dialog inputs.
 * @param locale - Current locale.
 * @param confirm - Receives the confirmed place.
 * @param close - Closes the dialog.
 * @returns Picker session.
 */
export function useStoragePicker(props: StoragePickerProps, locale: ComputedRef<string>, confirm: (selection: StorageSelection) => void, close: () => void): StoragePickerSession {
  const { workspace } = props;
  const id = ref<string>();
  const current = computed(() => workspace.records.value.find(record => record.id === id.value));
  const plugin = computed(() => workspace.plugins.find(item => item.id === current.value?.plugin));
  const form = shallowRef<ConnectionForm>();
  const selected = ref<string>();
  const fileName = ref(props.fileName ?? "");
  const replacing = shallowRef<StorageSelection>();
  const working = ref(false);
  const failure = ref("");
  const abort = new AbortController();
  onScopeDispose(() => abort.abort());

  const listing = useStorageListing(options => {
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
  const enter = (next: string | undefined, path: string, interactive: boolean): void => {
    id.value = next;
    form.value = undefined;
    listing.clear();
    listing.connection.value = undefined;
    if (next === undefined) form.value = createConnectionForm(workspace.plugins, undefined, locale.value);
    else show(path, interactive);
  };

  onMounted(() => void run(async () => {
    await workspace.load();
    const records = workspace.records.value;
    const start = records.find(record => record.id === props.start?.connection);
    enter((start ?? records[0])?.id, start === undefined ? "" : props.start?.path ?? "", false);
  }));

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
    const name = completeFileName(fileName.value, props.accept ?? []);
    if (name.includes("/")) throw new StorageError("invalid-path", "A file name cannot contain a slash.");
    const path = assertStoragePath(joinStoragePath(listing.path.value, name), false);
    const target = await inspectSaveTarget(await workspace.open(record.id, { interactive: true, signal: abort.signal }), path);
    if (abort.signal.aborted) return;
    fileName.value = name;
    const selection: StorageSelection = { record, path, ...target };
    if (target.entry === undefined) confirm(selection);
    else replacing.value = selection;
  };

  return {
    current, plugin, listing, form, selected, fileName, replacing, working, failure, show,
    ready: computed(() => form.value !== undefined ? form.value.complete.value
      : current.value !== undefined && listing.error.value === undefined && listing.connection.value !== undefined
        && (props.mode === "open" ? selected.value !== undefined : fileName.value.trim() !== "" && !listing.connection.value.capabilities.readOnly)),
    choose: next => enter(next, "", true),
    pick: path => {
      selected.value = path;
      const entry = listing.entries.value.find(item => item.path === path);
      if (props.mode === "save" && entry !== undefined) fileName.value = entry.name;
    },
    add: () => {
      failure.value = "";
      form.value = createConnectionForm(workspace.plugins, undefined, locale.value);
    },
    edit: () => {
      failure.value = "";
      form.value = createConnectionForm(workspace.plugins, current.value, locale.value, listing.error.value?.code !== "unauthenticated");
    },
    back: () => {
      failure.value = "";
      if (current.value === undefined) close();
      else form.value = undefined;
    },
    remove: async () => {
      const record = form.value?.record;
      if (record !== undefined) await run(async () => {
        await workspace.remove(record.id);
        enter(workspace.records.value[0]?.id, "", false);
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
