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
    name: { en: "This browser", "zh-CN": "浏览器内" },
    description: {
      en: "Files stay inside this browser. Other programs cannot see them, and clearing the site's data deletes them.",
      "zh-CN": "文件只保存在当前浏览器里，其他程序看不到；清除网站数据时会一起删除。"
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
