import { joinStoragePath } from "@quirekit/storage";
import type { StorageWatch } from "@quirekit/storage";
import { openDirectory } from "./handles.js";

/** One change reported by the browser. */
interface ObservedChange {
  /** Path from the observed directory. */
  readonly relativePathComponents: readonly string[];
  /** Kind of change. */
  readonly type: string;
  /** Previous path of a moved entry. */
  readonly relativePathMovedFrom?: readonly string[] | null;
}

/** Chromium's file observer, which is not standardized yet. */
interface FileObserver {
  /**
   * @param handle - Directory to observe.
   * @param options - Whether to include subdirectories.
   */
  observe(handle: FileSystemDirectoryHandle, options: { readonly recursive: boolean }): Promise<void>;
  /** Stops observing. */
  disconnect(): void;
}

declare const FileSystemObserver: (new (listener: (changes: readonly ObservedChange[]) => void) => FileObserver) | undefined;

/**
 * Reports changes below the connection root where the browser can observe files.
 *
 * @param root - Connection root.
 * @param observers - Collects active observers so that closing the connection can stop them.
 * @returns Watch ability, or undefined when the browser has none.
 */
export function createLocalWatch(root: FileSystemDirectoryHandle, observers: Set<() => void>): StorageWatch | undefined {
  if (typeof FileSystemObserver === "undefined") return undefined;
  const Observer = FileSystemObserver;
  return {
    subscribe: async (path, listener) => {
      const observer = new Observer(changes => {
        const paths = changes.flatMap(change => [change.relativePathComponents, change.relativePathMovedFrom ?? []])
          .map(parts => joinStoragePath(path, ...parts));
        listener([...new Set(paths)].filter(changed => !changed.endsWith(".crswap")));
      });
      await observer.observe(await openDirectory(root, path), { recursive: true });
      const stop = (): void => {
        observer.disconnect();
        observers.delete(stop);
      };
      observers.add(stop);
      return stop;
    }
  };
}
