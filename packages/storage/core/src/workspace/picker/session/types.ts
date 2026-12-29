import type { StorageFieldValue, StorageReadValue } from "../../state/types.js";
import type { StorageConnectionRecord, StoragePlugin } from "../../../index.js";
import type { StorageListing } from "../../browse/types.js";
import type { ConnectionForm } from "../../connect/types.js";
import type { StorageSelection } from "../types.js";

/** State and actions of one picker dialog. */
export interface StoragePickerSession {
  /** @returns Initial saved places once the dialog has mounted. */
  start(): Promise<void>;
  /** Cancel ownership of all outstanding requests. */
  dispose(): void;
  /** Connection being browsed. */
  readonly current: StorageReadValue<StorageConnectionRecord | undefined>;
  /** Storage kind of the current connection. */
  readonly plugin: StorageReadValue<StoragePlugin | undefined>;
  /** Folder contents. */
  readonly listing: StorageListing;
  /** Open connection form, or undefined while browsing. */
  readonly form: StorageFieldValue<ConnectionForm | undefined>;
  /** Chosen file. */
  readonly selected: StorageFieldValue<string | undefined>;
  /** Name while saving. */
  readonly fileName: StorageFieldValue<string>;
  /** Existing file waiting for the user's confirmation. */
  readonly replacing: StorageFieldValue<StorageSelection | undefined>;
  /** Whether a step of this dialog is running. */
  readonly working: StorageFieldValue<boolean>;
  /** Failure of the last step. */
  readonly failure: StorageFieldValue<string>;
  /** Whether the shown folder is the default one; undefined when the host or a read-only storage rules it out. */
  readonly isDefault: StorageReadValue<boolean | undefined>;
  /** Whether the default can be changed now; a new one needs an opened folder. */
  readonly canToggleDefault: StorageReadValue<boolean>;
  /** Makes the shown folder the default one, or stops that. */
  toggleDefault(): Promise<void>;
  /** Whether the main action can run. */
  readonly ready: StorageReadValue<boolean>;
  /** @param id - Connection chosen by the user. */
  choose(id: string): void;
  /**
   * @param path - Folder to show.
   * @param interactive - Whether a permission prompt may open.
   */
  show(path: string, interactive?: boolean): void;
  /** @param path - File chosen in the list. */
  pick(path: string | undefined): void;
  /** @param plugin - Provider picked from the location list. @returns Completion of the navigation or setup step. */
  chooseLocation(plugin: string): Promise<void>;
  /** Opens the form for a new connection. */
  add(): void;
  /** Opens the form for the current connection. */
  edit(): void;
  /** Leaves the form; without any saved connection the dialog closes. */
  back(): void;
  /** Removes the connection shown in the form. */
  remove(): Promise<void>;
  /** @param name - Folder to create in the current one. @returns Whether it exists now. */
  createFolder(name: string): Promise<boolean>;
  /** Runs the main action: stores the connection, or confirms the file. */
  submit(): Promise<void>;
}
