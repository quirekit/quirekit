import type { StorageEntry } from "../../index.js";
import { formatStorageSize, formatStorageTime } from "./format.js";

/**
 * @param entries - Ordered listing for one folder.
 * @param accept - Accepted suffixes, including the leading dot.
 * @returns Stable paths, visual order and permission to select each visible row.
 */
export function projectStorageEntries(entries: readonly StorageEntry[], accept: readonly string[]) {
  const extensions = accept.map(suffix => suffix.toLowerCase());
  const paths = new Map(entries.map(entry => [entry.path, entry]));
  const items = entries.map(entry => ({
    value: entry.path, label: entry.name, disabled: entry.kind === "file" && extensions.length > 0
      && !extensions.some(suffix => entry.name.toLowerCase().endsWith(suffix))
  }));
  return {paths,items};
}

/**
 * @param root - Display name of the active storage.
 * @param path - Relative folder path, empty at the root.
 * @returns Folder trail with links only for ancestors.
 */
export function storageBreadcrumbs(root: string, path: string) {
  const segments = path.split("/").filter(Boolean);
  return [root, ...segments].map((label,index) => ({
    key:segments.slice(0,index).join("/"), label, ...index === segments.length ? {} : {href:"#"}
  }));
}

/** @param entry - Listed item. @param locale - Active language. @returns Time and size when known. */
export function storageEntryDetails(entry: StorageEntry | undefined, locale: string): string {
  if (!entry || entry.kind === "directory") return "";
  return [entry.modified === undefined ? "" : formatStorageTime(entry.modified,locale),
    entry.size === undefined ? "" : formatStorageSize(entry.size,locale)].filter(Boolean).join(" · ");
}
