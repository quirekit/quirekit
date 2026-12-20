import type { StorageMessages } from "./types.js";

/** English texts. */
export const englishMessages: StorageMessages = {
  open: "Open from storage", save: "Save to storage", openAction: "Open", saveAction: "Save",
  connections: "Storage", add: "Add storage", addTitle: "Add storage", edit: "Connection settings",
  kind: "Storage type", unavailable: "Not supported by this browser", label: "Name",
  connect: "Test and save", back: "Back", remove: "Remove", removeTitle: "Remove this storage?",
  removeHint: "Only the connection is removed. Its files stay where they are.",
  chooseFolder: "Choose folder", secretKept: "Leave empty to keep the current one.",
  files: "Files", refresh: "Refresh", more: "Load more",
  incomplete: "The storage did not return every file.", empty: "This folder is empty", loading: "Loading…",
  newFolder: "New folder", create: "Create", fileName: "File name",
  authorize: "Allow access", signIn: "Enter sign-in details", signInRejected: "The sign-in details were refused. Check them and try again.", retry: "Try again", failed: "Cannot open",
  cancel: "Cancel", replaceTitle: "Replace the existing file?", replace: "Replace",
  conflictTitle: "This file was changed elsewhere", missingTitle: "The file is no longer there",
  conflictHint: "The file in the storage changed after you opened it. Your changes are not saved yet, and the stored file was not overwritten.",
  missingHint: "It may have been deleted, moved or renamed. Your changes are not saved yet and are still in the editor.",
  remoteModified: "Modified in the storage", remoteSize: "Size in the storage",
  saveCopy: "Save as", openLatest: "Open latest version", overwrite: "Overwrite anyway", recreate: "Create again",
  readOnly: "This connection can only read files.",
  guarantees: {
    atomic: "",
    checked: "Saving first checks whether the file was changed elsewhere. If it is saved from two places at the same moment, one change may still be lost.",
    none: "This storage cannot detect changes made elsewhere. Saving replaces the existing content."
  },
  errors: {
    conflict: "The file was changed elsewhere. Open it again and retry.",
    "already-exists": "A file or folder with this name already exists. Choose another name.",
    "not-found": "The file or folder was not found.",
    "not-empty": "The folder still has content.",
    locked: "Another program is using the file. Try again later.",
    unauthenticated: "Access must be allowed again, or sign-in details are missing.",
    forbidden: "This is not allowed here. Choose another folder, or check the account's permissions.",
    "rate-limited": "Too many requests. Try again later.",
    "quota-exceeded": "The storage is full.",
    "too-large": "The file is larger than this storage allows.",
    unreachable: "Cannot connect. Check the network and the address, and that the storage allows requests from web pages.",
    unsupported: "This storage does not support that.",
    "invalid-path": "This name cannot be used. Choose another one.",
    "invalid-config": "The connection settings are incomplete or wrong.",
    aborted: "The operation was cancelled.",
    unexpected: "The storage gave an unexpected answer. Try again later."
  },
  replaceHint: name => `“${name}” already exists. Saving replaces its content.`
};
