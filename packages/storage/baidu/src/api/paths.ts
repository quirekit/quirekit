/**
 * @param path - Storage path, `""` for the root.
 * @returns Absolute Netdisk path.
 */
export function toBaiduPath(path: string): string {
  return `/${path}`;
}

/**
 * @param path - Absolute Netdisk path.
 * @returns Storage path without the leading `/`.
 */
export function fromBaiduPath(path: string): string {
  return path.replace(/^\/+/u, "").replace(/\/+$/u, "");
}
