import { createTheme, type QuireKitTheme } from "@quirekit/ui";

// Dialogs opened by document commands mount outside Vue's provider tree.
const owners = new WeakMap<HTMLElement, () => QuireKitTheme>();

/**
 * @param root - Mounted workspace containing this editor.
 * @param current - Reads the current theme, including any host customization.
 * @returns Cleanup for this workspace only.
 */
export function ownBlockTheme(root: HTMLElement, current: () => QuireKitTheme): () => void {
  owners.set(root, current);
  return () => { if (owners.get(root) === current) owners.delete(root); };
}

/** @param element - Editor surface opening the task. @returns The nearest workspace theme or the standalone editor scheme. */
export function readBlockTheme(element: HTMLElement): QuireKitTheme {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const current = owners.get(node);
    if (current) return current();
  }
  return createTheme({ scheme: element.closest<HTMLElement>("[data-qk-scheme]")?.dataset.qkScheme === "dark" ? "dark" : "light" });
}
