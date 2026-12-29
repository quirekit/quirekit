import type { ClassicEditorFontLibrary } from "@classic/types";

/**
 * @param library - This document's current managed font source, absent for local-only hosts.
 * @param family - The logical CSS family to use.
 * @param active - Whether the panel, command target and edit permission remain current.
 * @param apply - The single command for a selection or document font slot.
 * @returns A synchronous edit for available fonts, otherwise an edit after successful installation.
 */
export function commitClassicFont(library: ClassicEditorFontLibrary | undefined, family:string,
  active: () => boolean, apply: () => boolean): boolean | Promise<boolean> {
  if (!active() || !family) return false;
  /** @returns Whether the choice was still current and accepted. */
  function commit(): boolean {
    if (!active() || !apply()) return false;
    library?.rememberRecentFamily(family);
    return true;
  }
  // Loaded font bytes belong to the host, but a pending command belongs to its
  // original target and must not leak into the next document or script slot.
  if (library?.importedFamilies.some(entry => entry.family === family) &&
    !["installed","local","registered"].includes(library.getStatus(family).phase)) {
    return library.install(family).then(commit);
  }
  return commit();
}
