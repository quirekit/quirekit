import type { StorageErrorCode, StorageWriteGuarantee } from "../../index.js";

/** Interface texts of the storage dialogs. */
export interface StorageMessages {
  /** Title while opening a file. */
  readonly open: string;
  /** Title while saving a file. */
  readonly save: string;
  /** Confirms the file to open. */
  readonly openAction: string;
  /** Confirms the place to save to. */
  readonly saveAction: string;
  /** Label of the list of connections. */
  readonly connections: string;
  /** Starts a new connection. */
  readonly add: string;
  /** Title of the form for a new connection. */
  readonly addTitle: string;
  /** Title of the form for an existing connection, and its button. */
  readonly edit: string;
  /** Label of the storage kind. */
  readonly kind: string;
  /** Added to kinds the environment does not support. */
  readonly unavailable: string;
  /** Label of the connection name. */
  readonly label: string;
  /** Stores the tested connection. */
  readonly connect: string;
  /** Returns to the files. */
  readonly back: string;
  /** Forgets the connection. */
  readonly remove: string;
  /** Title of the removal question. */
  readonly removeTitle: string;
  /** What removing does not do. */
  readonly removeHint: string;
  /** Opens the platform's folder picker. */
  readonly chooseFolder: string;
  /** Explains that an empty secret stays as it is. */
  readonly secretKept: string;
  /** Label of the file list. */
  readonly files: string;
  /** Reads the folder again. */
  readonly refresh: string;
  /** Shows the next page of a listing. */
  readonly more: string;
  /** The storage could not list everything. */
  readonly incomplete: string;
  /** The folder has no content. */
  readonly empty: string;
  /** Waiting for the storage. */
  readonly loading: string;
  /** Shown until the user picks a storage. */
  readonly choosePlace: string;
  /** Starts naming a folder, and the label of its name. */
  readonly newFolder: string;
  /** Creates the folder. */
  readonly create: string;
  /** Makes the shown folder the place for new files. */
  readonly setDefault: string;
  /** Stops using the shown folder for new files. */
  readonly clearDefault: string;
  /** Marks the connection that holds the default folder. */
  readonly isDefault: string;
  /** What a default folder does. */
  readonly defaultHint: string;
  /** Why no default can be set yet. */
  readonly defaultNeedsAccess: string;
  /** Label of the folder a new file goes to. */
  readonly place: string;
  /** Leads from the default folder to all storages. */
  readonly changePlace: string;
  /** Label of the file name. */
  readonly fileName: string;
  /** Asks the browser for access again. */
  readonly authorize: string;
  /** Leads to missing credentials. */
  readonly signIn: string;
  /** The entered credentials were refused. */
  readonly signInRejected: string;
  /** Repeats a failed step. */
  readonly retry: string;
  /** Heading when a storage cannot be opened. */
  readonly failed: string;
  /** Closes a dialog without a change. */
  readonly cancel: string;
  /** Title of the replacement question. */
  readonly replaceTitle: string;
  /** Confirms replacing. */
  readonly replace: string;
  /** Title of the conflict dialog. */
  readonly conflictTitle: string;
  /** Title when the file is gone. */
  readonly missingTitle: string;
  /** Explains that nothing was overwritten. */
  readonly conflictHint: string;
  /** Explains that the document is still open. */
  readonly missingHint: string;
  /** Label of the remote modification time. */
  readonly remoteModified: string;
  /** Label of the remote size. */
  readonly remoteSize: string;
  /** Saves under another name. */
  readonly saveCopy: string;
  /** Discards local changes for the remote version. */
  readonly openLatest: string;
  /** Replaces the remote version. */
  readonly overwrite: string;
  /** Saves a deleted file again. */
  readonly recreate: string;
  /** The connection refuses changes. */
  readonly readOnly: string;
  /** What each protection means for the user; firm protection needs no note. */
  readonly guarantees: Readonly<Record<StorageWriteGuarantee, string>>;
  /** Reason and next step of each failure. */
  readonly errors: Readonly<Record<StorageErrorCode, string>>;
  /**
   * @param name - Existing file.
   * @returns Question about replacing it.
   */
  replaceHint(name: string): string;
}
