import type { QuireClipboardCarriedContent, QuireClipboardResource, QuireMountedEditorView } from "@quirekit/core";
import { Fragment, Slice, type Node as PMNode } from "@quirekit/pm";

/** Upper bound of nesting levels followed, such as a text box inside a note inside a text box. */
const maxDepth = 32;

/** @param resource - Clipboard resource. @returns Its identity among the resources of one transfer. */
function keyOf(resource: QuireClipboardResource): string {
  return `${resource.namespace}\u0000${resource.version}\u0000${resource.key}`;
}

/**
 * @param resource - Clipboard resource.
 * @param view - View whose owners read their resources.
 * @returns The content the resource carries, or null when it carries none.
 */
function readCarried(resource: QuireClipboardResource, view: QuireMountedEditorView): Fragment | null {
  let content: Fragment | null = null;
  view.someProp("quireClipboardResourceContent", (read) => {
    content = read(resource, view.state.schema);
    return content !== null;
  });
  return content;
}

/** @param fragments - Content in order. @returns One fragment holding their nodes side by side. */
function join(fragments: readonly Fragment[]): Fragment {
  const nodes: PMNode[] = [];
  for (const fragment of fragments) fragment.forEach(node => { nodes.push(node); });
  return Fragment.fromArray(nodes);
}

/**
 * Collects the resources of copied content and of everything the resources carry, to the bottom: the
 * text of a copied text box is looked into as if it had been selected, and so is a text box inside it.
 *
 * @param slice - Copied slice.
 * @param view - Source view.
 * @param collect - Runs every owner's collection over some content.
 * @returns The resources of the whole copy.
 */
export function collectCarriedResources(
  slice: Slice, view: QuireMountedEditorView, collect: (content: Slice) => readonly QuireClipboardResource[]
): readonly QuireClipboardResource[] {
  const seen = new Set<string>();
  const carried: Fragment[] = [];
  let resources = collect(slice);
  for (let depth = 0; depth < maxDepth; depth += 1) {
    let grew = false;
    for (const resource of resources) {
      if (seen.has(keyOf(resource))) continue;
      seen.add(keyOf(resource));
      const content = readCarried(resource, view);
      if (content !== null) { carried.push(content); grew = true; }
    }
    if (!grew) return resources;
    resources = collect(new Slice(join([slice.content, ...carried]), slice.openStart, slice.openEnd));
  }
  return resources;
}

/** Pasted content with what its resources carry placed after it, so every owner remaps both together. */
export interface QuireClipboardCarriedSlice {
  /** The pasted content followed by each carried content. */
  readonly slice: Slice;
  /**
   * Splits remapped content back into the pasted part and the carried parts.
   * @param remapped - Content after every owner remapped it.
   * @returns The pasted slice and each resource's content, or null when an owner changed the layout.
   */
  readonly split: (remapped: Slice) => { readonly slice: Slice; readonly carried: QuireClipboardCarriedContent } | null;
}

/**
 * @param slice - Pasted content.
 * @param resources - Resources of the paste.
 * @param view - Receiving view.
 * @returns Content to remap, or null when no resource carries any.
 */
export function attachCarriedContent(
  slice: Slice, resources: readonly QuireClipboardResource[], view: QuireMountedEditorView
): QuireClipboardCarriedSlice | null {
  const parts: { readonly key: string; readonly size: number }[] = [];
  const fragments: Fragment[] = [];
  for (const resource of resources) {
    let content: Fragment | null = null;
    try { content = readCarried(resource, view); } catch { content = null; }
    if (content === null || parts.some(part => part.key === keyOf(resource))) continue;
    parts.push({ key: keyOf(resource), size: content.childCount });
    fragments.push(content);
  }
  if (parts.length === 0) return null;
  const pasted = slice.content.childCount;
  return {
    slice: new Slice(join([slice.content, ...fragments]), slice.openStart, slice.openEnd),
    split: (remapped) => {
      const nodes: PMNode[] = [];
      remapped.content.forEach(node => { nodes.push(node); });
      if (nodes.length !== pasted + parts.reduce((sum, part) => sum + part.size, 0)) return null;
      const byKey = new Map<string, Fragment>();
      let at = pasted;
      for (const part of parts) {
        byKey.set(part.key, Fragment.fromArray(nodes.slice(at, at + part.size)));
        at += part.size;
      }
      return { slice: new Slice(Fragment.fromArray(nodes.slice(0, pasted)), remapped.openStart, remapped.openEnd),
        carried: resource => byKey.get(keyOf(resource)) };
    }
  };
}
