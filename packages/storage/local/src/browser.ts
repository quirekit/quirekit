import type { StoragePlugin } from "@quirekit/storage";
import { createDirectoryConnection } from "./connection.js";

/** Options of {@link browserStorage}. */
export interface BrowserStorageOptions {
  /** Directory inside the site's private storage. */
  readonly directory?: string;
}

/**
 * Creates the plugin for files kept inside the browser. It works where pages cannot open folders,
 * but other programs cannot see the files and clearing the site's data deletes them.
 *
 * @param options - Location inside the private storage.
 * @returns Storage plugin.
 */
export function browserStorage({ directory = "quirekit-files" }: BrowserStorageOptions = {}): StoragePlugin {
  return {
    id: "browser",
    name: { en: "Browser storage", "zh-CN": "浏览器存储" },
    description: {
      en: "Files are visible only in this browser. Clearing the site's data deletes them.",
      "zh-CN": "只在这个浏览器里能看到，清除网站数据会一并删除。"
    },
    fields: [],
    isAvailable: () => typeof navigator !== "undefined" && navigator.storage?.getDirectory !== undefined
      && typeof FileSystemFileHandle !== "undefined" && "createWritable" in FileSystemFileHandle.prototype,
    connect: async () => {
      // Without persistence the browser may delete the files when disk space runs low.
      await navigator.storage.persist?.().catch(() => false);
      const root = await navigator.storage.getDirectory();
      return createDirectoryConnection(await root.getDirectoryHandle(directory, { create: true }));
    }
  };
}
