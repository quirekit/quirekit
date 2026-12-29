import { fromBaiduPath } from "./api/paths.js";

/** Where a path lies relative to the folders the user allowed. */
export type BaiduPlace =
  /** Inside an allowed folder: the Netdisk answers for it. */
  | "inside"
  /** Above allowed folders: shown as directories leading to them, without content of its own. */
  | "above"
  /** Neither: invisible to this connection. */
  | "outside";

/** The part of the drive one authorization reaches. */
export interface BaiduScope {
  /**
   * @param path - Storage path.
   * @returns Where it lies.
   */
  place(path: string): BaiduPlace;
  /**
   * @param path - Storage path that lies above allowed folders.
   * @returns Names of the directories under it that lead to allowed folders.
   */
  children(path: string): string[];
  /**
   * @param path - Storage path.
   * @returns Whether it is one of the allowed folders, whose parent may lie outside.
   */
  isRoot(path: string): boolean;
}

/**
 * @param authorized - Absolute Netdisk paths the user allowed; `/` or none means the whole drive.
 * @returns The scope.
 */
export function createBaiduScope(authorized: readonly string[]): BaiduScope {
  const roots = authorized.map(fromBaiduPath);
  const whole = roots.length === 0 || roots.includes("");
  const under = (path: string, parent: string): boolean => path === parent || path.startsWith(`${parent}/`);
  return {
    place: path => {
      if (whole || roots.some(root => under(path, root))) return "inside";
      return path === "" || roots.some(root => root.startsWith(`${path}/`)) ? "above" : "outside";
    },
    children: path => [...new Set(roots
      .filter(root => path === "" || root.startsWith(`${path}/`))
      .map(root => root.slice(path === "" ? 0 : path.length + 1).split("/")[0]!))],
    isRoot: path => !whole && roots.includes(path)
  };
}
