import { OFDSourceError } from "../../error";
import type { OFDTextObjectAction } from "../types";

/**
 * @param value - Attribute text.
 * @returns XML-escaped attribute value.
 */
function attribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Serializes click actions for a text drawing: a URI, a jump to a named bookmark, or a jump to a point of a page.
 * @param actions - Typed actions in execution order.
 * @param prefix - Namespace prefix of the owning element.
 * @returns Standard `Actions` XML, or an empty string when there are none.
 */
export function serializeSourceTextActions(
  actions: readonly OFDTextObjectAction[] | undefined,
  prefix: string
): string {
  if (!actions?.length) {
    return "";
  }
  if (!Array.isArray(actions) || actions.length > 16) {
    throw new OFDSourceError("Invalid text actions.");
  }
  return `<${prefix}Actions>${actions
    .map(action => {
      if (
        action?.type === "uri" &&
        typeof action.uri === "string" &&
        action.uri.length > 0 &&
        action.uri.length <= 4096 &&
        !/[\u0000-\u001F]/u.test(action.uri)
      ) {
        return `<${prefix}Action Event="CLICK"><${prefix}URI URI="${attribute(action.uri)}"/></${prefix}Action>`;
      }
      if (
        action?.type === "goto-bookmark" &&
        typeof action.bookmark === "string" &&
        /^[^\u0000-\u001F]{1,200}$/u.test(action.bookmark)
      ) {
        return `<${prefix}Action Event="CLICK"><${prefix}Goto><${prefix}Bookmark Name="${attribute(action.bookmark)}"/></${prefix}Goto></${prefix}Action>`;
      }
      if (
        action?.type === "goto-page" &&
        typeof action.pageId === "string" &&
        /^[1-9]\d*$/u.test(action.pageId) &&
        [action.left, action.top].every(Number.isFinite)
      ) {
        return `<${prefix}Action Event="CLICK"><${prefix}Goto><${prefix}Dest Type="XYZ" PageID="${action.pageId}" Left="${action.left}" Top="${action.top}"/></${prefix}Goto></${prefix}Action>`;
      }

      throw new OFDSourceError("Unsupported text action.");
    })
    .join("")}</${prefix}Actions>`;
}
