import { OFDSourceError } from "../error";
import type { IndexedSourceObject, SourceBase } from "../model/types";
import { editableSourceDocument } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import { copySourceElement, sourceNamespaceScope } from "./copy";
import { sourceMovedResources } from "./resources";
import type { OFDMoveObjectsChange } from "./types";

/**
 * Moves drawings between pages of one document as retained XML, keeping IDs and drawing order.
 * Coordinates are page-space, so drawings keep their Boundary; callers reposition them with field changes.
 * @param base - Current source graph.
 * @param change - Validated ownership intent.
 * @param entries - Transaction-owned archive entries.
 */
export function moveSourceObjects(
  base: SourceBase,
  change: OFDMoveObjectsChange,
  entries: Map<string, Uint8Array>
): void {
  const plan = planSourceMoveObjects(base, change);
  for (const [path, edits] of plan.edits) {
    entries.set(path, new TextEncoder().encode(applySourceEdits(base.xml.get(path)!.text, edits)));
  }
}

/** Page and Document edits of one move, in the coordinates of the graph it was planned on. */
export interface SourceMovePlan {
  /** Edits by entry path: removals on source pages, the insertion on the target page and resource declarations. */
  readonly edits: ReadonlyMap<string, readonly SourceEdit[]>;
  /** Whether the move declares resources in its Document. */
  readonly declares: boolean;
}

/**
 * Plans a move without writing it, so consecutive moves can be written together; see `planSourceMoveRun`.
 * @param base - Current source graph.
 * @param change - Validated ownership intent.
 * @returns Edits by entry path.
 */
export function planSourceMoveObjects(
  base: SourceBase,
  change: OFDMoveObjectsChange
): SourceMovePlan {
  if (
    !Array.isArray(change.keys) ||
    !change.keys.length ||
    change.keys.length > 10_000 ||
    new Set(change.keys).size !== change.keys.length
  ) {
    throw new OFDSourceError("Invalid object move.");
  }

  const target = base.pages.find(page => page.path === change.targetPagePath);

  if (!target) {
    throw new OFDSourceError("Unknown physical page.");
  }

  editableSourceDocument(base, target.documentPath);
  const moved = change.keys.map(key => {
    const entry = base.objects.get(key);
    if (
      !entry ||
      !entry.object.editable ||
      entry.object.documentPath !== target.documentPath ||
      entry.object.pagePath === target.path ||
      !drawingLayer(entry.element.parent)
    ) {
      throw new OFDSourceError(
        "Moved objects require editable drawings of another page in the same document."
      );
    }
    return entry;
  });
  const destination = moveDestination(base, change, target.path);

  for (const entry of moved) {
    const layer = drawingLayer(entry.element.parent)!;
    if (
      layerType(layer) !== layerType(destination.layer) ||
      layer.attributes.get("DrawParam")?.value !==
        destination.layer.attributes.get("DrawParam")?.value
    ) {
      throw new OFDSourceError(
        "Moved objects require a target layer with the same type and drawing parameters."
      );
    }
  }
  // Removal edits stay in each source page's original coordinates; the target and the Document are different entries.
  const removals = new Map<string, SourceEdit[]>();

  for (const entry of moved) {
    const edits = removals.get(entry.object.pagePath) ?? [];
    edits.push({ start: entry.element.outerStart, end: entry.element.outerEnd, value: "" });
    removals.set(entry.object.pagePath, edits);
  }

  const scope = sourceNamespaceScope(destination.parent);
  const xml = moved
    .map(entry =>
      copySourceElement(base.xml.get(entry.object.pagePath)!.text, entry.element, scope)
    )
    .join("");
  const declarations = sourceMovedResources(base, moved, target.path);
  const documentPath = moved[0]!.object.documentPath;

  if (declarations.length) {
    removals.set(documentPath, [...declarations]);
  }

  const edits: SourceEdit[] = [];

  if (destination.after) {
    edits.push({ start: destination.after.outerEnd, end: destination.after.outerEnd, value: xml });
  } else if (destination.layer.selfClosing) {
    edits.push({
      start: destination.layer.insertAt,
      end: destination.layer.outerEnd,
      value: `>${xml}</${destination.layer.name}>`
    });
  } else {
    edits.push({ start: destination.layer.closeAt, end: destination.layer.closeAt, value: xml });
  }

  removals.set(target.path, edits);
  return { edits: removals, declares: declarations.length > 0 };
}

/** Insertion point of a moved group on its target page. */
interface MoveDestination {
  /** Standard layer that owns the drawing context. */
  readonly layer: SourceElement;
  /** Direct parent of the inserted drawings: the layer or an identity-only PageBlock. */
  readonly parent: SourceElement;
  /** Drawing after which the group is inserted, when anchored. */
  readonly after?: SourceElement;
}

/**
 * Resolves the anchor or the first body layer of the target page.
 * @param base - Current source graph.
 * @param change - Move intent.
 * @param targetPath - Target page entry.
 * @returns Target layer, parent and optional anchor.
 */
function moveDestination(
  base: SourceBase,
  change: OFDMoveObjectsChange,
  targetPath: string
): MoveDestination {
  if (change.afterKey !== undefined) {
    const anchor: IndexedSourceObject | undefined = base.objects.get(change.afterKey);
    const layer = drawingLayer(anchor?.element.parent);

    if (
      !anchor ||
      anchor.object.pagePath !== targetPath ||
      change.keys.includes(change.afterKey) ||
      !layer
    ) {
      throw new OFDSourceError("Move anchor must be a drawing on the target page.");
    }
    return { layer, parent: anchor.element.parent!, after: anchor.element };
  }

  const content = sourceChild(base.xml.get(targetPath)!.root, "Content");
  const layer =
    content && sourceChildren(content, "Layer").find(node => layerType(node) === "Body");

  if (!layer) {
    throw new OFDSourceError("Target page requires a body layer.");
  }
  return { layer, parent: layer };
}

/**
 * Resolves the standard layer of a Layer or identity-only PageBlock parent.
 * @param parent - Direct drawing parent.
 * @returns Owning layer, or undefined for extended grouping semantics.
 */
function drawingLayer(parent: SourceElement | undefined): SourceElement | undefined {
  while (parent?.namespace === ofdNamespace && parent.localName === "PageBlock") {
    if (
      [...parent.attributes.keys()].some(
        name => name !== "ID" && name !== "xmlns" && !name.startsWith("xmlns:")
      )
    ) {
      return undefined;
    }
    parent = parent.parent;
  }
  return parent?.namespace === ofdNamespace && parent.localName === "Layer" ? parent : undefined;
}

/**
 * Reads a layer's standard stacking type.
 * @param layer - Standard Layer element.
 * @returns Declared type, defaulting to Body.
 */
function layerType(layer: SourceElement): string {
  return layer.attributes.get("Type")?.value ?? "Body";
}
