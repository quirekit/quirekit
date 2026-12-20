import { StorageError } from "@quirekit/storage";
import type { StoragePlugin } from "@quirekit/storage";
import { createDirectoryConnection } from "./connection.js";

/** Permission methods Chromium adds to handles of user folders. */
interface PermissionHandle {
  /**
   * @param descriptor - Requested access.
   * @returns Current state without a prompt.
   */
  queryPermission?(descriptor: { readonly mode: "read" | "readwrite" }): Promise<PermissionState>;
  /**
   * @param descriptor - Requested access.
   * @returns State after asking the user.
   */
  requestPermission?(descriptor: { readonly mode: "read" | "readwrite" }): Promise<PermissionState>;
}

/**
 * Finds out whether the folder may be used, asking only after a user gesture.
 *
 * @param handle - Folder handle.
 * @param interactive - Whether a prompt may open.
 * @returns Whether access is limited to reading.
 */
async function resolveAccess(handle: FileSystemDirectoryHandle & PermissionHandle, interactive: boolean): Promise<{ readonly readOnly: boolean }> {
  const query = async (mode: "read" | "readwrite"): Promise<boolean> => await handle.queryPermission?.({ mode }) !== "prompt"
    && await handle.queryPermission?.({ mode }) !== "denied";
  if (await query("readwrite")) return { readOnly: false };
  if (interactive && await handle.requestPermission?.({ mode: "readwrite" }) === "granted") return { readOnly: false };
  if (await query("read")) return { readOnly: true };
  throw new StorageError("unauthenticated", "The browser needs permission to open this folder again.");
}

/**
 * Creates the plugin for a folder on the user's computer. Requires a browser that lets pages open
 * folders, currently Chromium. The connection record holds the folder handle.
 *
 * @returns Storage plugin.
 */
export function localFolderStorage(): StoragePlugin {
  return {
    id: "local-folder",
    name: { en: "Folder on this computer", "zh-CN": "本机文件夹" },
    description: {
      en: "Opens and saves files directly in a folder you choose.",
      "zh-CN": "直接打开和保存所选文件夹里的文件。"
    },
    fields: [{ name: "directory", type: "directory", required: true, label: { en: "Folder", "zh-CN": "文件夹" } }],
    isAvailable: () => typeof window !== "undefined" && "showDirectoryPicker" in window,
    connect: async ({ values, interactive }) => {
      const handle = values["directory"] as Partial<FileSystemDirectoryHandle> | undefined;
      if (handle?.kind !== "directory") throw new StorageError("invalid-config", "The saved folder cannot be opened. Choose it again.");
      const { readOnly } = await resolveAccess(handle as FileSystemDirectoryHandle, interactive);
      return createDirectoryConnection(handle as FileSystemDirectoryHandle, readOnly);
    }
  };
}
