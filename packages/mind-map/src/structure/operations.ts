import { readMindMapDocument } from "../model/document";
import type { MindMapDocument } from "../model/types";
import { collapseStructureTree, copyStructureTree, locateStructureTopic, pinMindMapStructureSides } from "./tree";
import type { MindMapStructureCommand, MindMapStructureResult, MutableMindMapNode } from "./types";

/**
 * Applies one structural intent without changing host revision or mutating source references.
 * @param document - Complete canonical forest.
 * @param ids - Explicit selection; single-topic moves refuse ambiguous multi-selection.
 * @param command - Structural or recursive visibility intent.
 * @param createId - Host-independent identity allocator, required when inserting a parent.
 * @param parentText - Initial text for a newly inserted parent only.
 * @returns A validated atomic result, or the original document for a no-op.
 */
export function editMindMapStructure(document: MindMapDocument, ids: readonly string[], command: MindMapStructureCommand,
  createId?: () => string, parentText = "父主题"): MindMapStructureResult {
  const source = readMindMapDocument(document), root = copyStructureTree(source.root);
  const floating = (source.floatingTopics ?? []).map(topic => ({ ...topic, root: copyStructureTree(topic.root) }));
  const roots = [root, ...floating.map(topic => topic.root)], selection = [...new Set(ids)];
  const noop = { document, selectedIds: selection };
  /** @param selectedIds - Identities following a successful change. @returns Frozen model after all mutations validate. */
  function finish(selectedIds = selection): MindMapStructureResult {
    return { document: readMindMapDocument({ ...source, root,
      ...(source.version !== 1 ? { floatingTopics: floating } : {}) }), selectedIds };
  }

  // Visibility consumes each subtree once, including hidden topics, but never collapses the main root.
  if (["expand-selected", "collapse-selected", "expand-all", "collapse-all"].includes(command)) {
    const selected = new Set(command.endsWith("-all") ? roots.map(node => node.id) : selection);
    let changed = false;
    for (const tree of roots) changed = collapseStructureTree(tree, selected, command.startsWith("collapse"), root.id) || changed;
    return changed ? finish() : noop;
  }
  if (selection.length !== 1 || selection[0] === root.id) return noop;
  const location = roots.map(tree => locateStructureTopic(tree, selection[0]!)).find(Boolean);
  if (!location) return noop;
  const { node, parent, grandparent } = location;

  // Freeze layout-derived sides before changing root order, so unrelated branches do not jump across the root.
  if (source.layout === "mind-map") pinMindMapStructureSides(root);
  const siblings = parent?.children.filter(child => parent !== root || source.layout !== "mind-map" || child.side === node.side) ?? [];
  const index = siblings.indexOf(node), previous = siblings[index - 1], next = siblings[index + 1];
  if (command === "add-parent") {
    if (!createId) throw new TypeError("Inserting a parent requires an identity allocator");
    const wrapper: MutableMindMapNode = { id: createId(), text: parentText, collapsed: false, children: [node],
      ...(node.side ? { side: node.side } : {}) };
    delete node.side;
    if (parent) parent.children.splice(parent.children.indexOf(node), 1, wrapper);
    else floating.find(topic => topic.root === node)!.root = wrapper;
    return finish([wrapper.id]);
  }
  if (command === "indent") {
    if (!parent || !previous) return noop;
    parent.children.splice(parent.children.indexOf(node), 1);
    delete node.side; previous.children.push(node); previous.collapsed = false;
  } else if (command === "outdent") {
    if (!parent || !grandparent) return noop;
    parent.children.splice(parent.children.indexOf(node), 1);
    if (grandparent === root && parent.side) node.side = parent.side;
    grandparent.children.splice(grandparent.children.indexOf(parent) + 1, 0, node);
    grandparent.collapsed = false;
  } else if (command === "move-up" || command === "move-down") {
    const other = command === "move-up" ? previous : next;
    if (!parent || !other) return noop;
    const from = parent.children.indexOf(node), to = parent.children.indexOf(other);
    [parent.children[from], parent.children[to]] = [other, node];
  } else throw new TypeError("Unsupported mind map structure command");
  return finish();
}

/**
 * Reorders siblings as one block, preserving the order within the moved group.
 * @param document - Validated source forest.
 * @param ids - Siblings to move from the anchor's parent and layout side.
 * @param anchorId - Stable identity of the sibling beside the drop slot.
 * @param placement - Whether to insert before or after the anchor.
 * @returns Validated result, or the original document when the drop has no effect.
 */
export function reorderMindMapTopics(document: MindMapDocument, ids: readonly string[], anchorId: string,
  placement: "before" | "after"): MindMapDocument {
  const selected = new Set(ids);
  if (!selected.size || selected.has(anchorId)) return document;
  const root = copyStructureTree(document.root);
  const floating = document.floatingTopics?.map(topic => ({ ...topic, root: copyStructureTree(topic.root) }));
  const location = [root, ...(floating ?? []).map(topic => topic.root)].map(tree => locateStructureTopic(tree, anchorId)).find(Boolean);
  if (!location?.parent) return document;
  const { node: anchor, parent } = location;
  const balanced = parent === root && document.layout === "mind-map";
  if (balanced) pinMindMapStructureSides(root);
  const siblings = balanced ? parent.children.filter(child => child.side === anchor.side) : parent.children;
  const moved = siblings.filter(child => selected.has(child.id));
  if (moved.length !== selected.size) return document;

  const reordered = siblings.filter(child => !selected.has(child.id));
  const slot = reordered.indexOf(anchor) + (placement === "after" ? 1 : 0);
  reordered.splice(slot, 0, ...moved);
  if (reordered.every((child, index) => child === siblings[index])) return document;

  // Keep the untouched side in its existing source slots in the balanced layout.
  let next = 0;
  parent.children = balanced ? parent.children.map(child => child.side === anchor.side ? reordered[next++]! : child) : reordered;
  return readMindMapDocument({ ...document, root, ...(floating ? { floatingTopics: floating } : {}) });
}
