/**
 * Compares two entity tags. Servers may call the same version weak right after a write and strong
 * moments later, so the marker is ignored.
 *
 * @param left - First version.
 * @param right - Second version.
 * @returns Whether both name the same content.
 */
export function sameVersion(left: string | undefined, right: string | undefined): boolean {
  return left !== undefined && right !== undefined && left.replace(/^W\//u, "") === right.replace(/^W\//u, "");
}

/**
 * Builds the header that makes a request succeed only for one version.
 *
 * @param address - Absolute address of the file.
 * @param version - Entity tag.
 * @returns `If-Match` for strong tags. Weak tags never match there, so they use WebDAV's `If`.
 */
export function versionHeader(address: string, version: string): Record<string, string> {
  return version.startsWith("W/") ? { if: `<${address}> ([${version}])` } : { "if-match": version };
}
