import type { SourceBase } from "../../model/types";
import { sourceChild, sourceChildren } from "../../xml/parse";
import { sourceDestinationValue } from "../destination";
import type { OFDTextObjectAction } from "../types";

/**
 * Reads the click actions of a text drawing in the forms this package writes: a URI, a jump to a named bookmark, or an
 * XYZ jump to a point of a page.
 * Other action forms are not returned, so they are never copied onto new drawings.
 * @param base - Current source graph.
 * @param key - Text drawing identity.
 * @returns Actions in execution order.
 */
export function readSourceTextActions(
  base: SourceBase,
  key: string
): readonly OFDTextObjectAction[] {
  const element = base.objects.get(key)?.element;
  const actions = element && sourceChild(element, "Actions");

  if (!actions) {
    return [];
  }
  return sourceChildren(actions, "Action").flatMap((action): OFDTextObjectAction[] => {
    if (action.attributes.get("Event")?.value !== "CLICK") {
      return [];
    }

    const uri = sourceChild(action, "URI")?.attributes.get("URI")?.value;

    if (uri) {
      return [{ type: "uri", uri }];
    }

    const goto = sourceChild(action, "Goto");
    const bookmark = goto && sourceChild(goto, "Bookmark")?.attributes.get("Name")?.value;

    if (bookmark) {
      return [{ type: "goto-bookmark", bookmark }];
    }

    const dest = goto && sourceChild(goto, "Dest");
    const pageId = dest?.attributes.get("PageID")?.value;
    const left = Number((dest && sourceDestinationValue(dest, "Left")) ?? 0);
    const top = Number((dest && sourceDestinationValue(dest, "Top")) ?? 0);
    return dest?.attributes.get("Type")?.value === "XYZ" &&
      pageId &&
      Number.isFinite(left) &&
      Number.isFinite(top)
      ? [{ type: "goto-page", pageId: pageId.trim(), left, top }]
      : [];
  });
}
