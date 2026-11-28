import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import type { OFDRestackObjectsChange } from "./types";

/**
 * Moves drawings to the start or end of their parent as retained XML, so they paint beneath or above its other drawings.
 * The parent's content is rewritten in one edit; every other byte of the page stays as it was.
 * @param base - Current source graph.
 * @param change - Validated drawing-order intent.
 * @param entries - Transaction-owned archive entries.
 */
export function restackSourceObjects(
  base: SourceBase,
  change: OFDRestackObjectsChange,
  entries: Map<string, Uint8Array>
): void {
  if (
    !Array.isArray(change.keys) ||
    !change.keys.length ||
    change.keys.length > 10_000 ||
    new Set(change.keys).size !== change.keys.length ||
    (change.placement !== "back" && change.placement !== "front")
  ) {
    throw new OFDSourceError("Invalid object restacking.");
  }

  const moved = change.keys.map(key => base.objects.get(key));
  const first = moved[0];
  const parent = first?.element.parent;

  if (
    !first ||
    !parent ||
    moved.some(entry => !entry || !entry.object.editable || entry.element.parent !== parent)
  ) {
    throw new OFDSourceError("Restacked objects must be editable drawings sharing one parent.");
  }

  const path = first.object.pagePath;
  const text = base.xml.get(path)!.text;
  // The parent's content without the moved drawings, then with them at its start or end in the given order.
  const ranges = moved.map(entry => entry!.element).sort((a, b) => a.outerStart - b.outerStart);
  let rest = "";
  let at = parent.contentAt;

  for (const element of ranges) {
    rest += text.slice(at, element.outerStart);
    at = element.outerEnd;
  }

  rest += text.slice(at, parent.closeAt);
  const group = moved
    .map(entry => text.slice(entry!.element.outerStart, entry!.element.outerEnd))
    .join("");
  const value = change.placement === "back" ? group + rest : rest + group;
  entries.set(
    path,
    new TextEncoder().encode(
      applySourceEdits(text, [{ start: parent.contentAt, end: parent.closeAt, value }])
    )
  );
}
