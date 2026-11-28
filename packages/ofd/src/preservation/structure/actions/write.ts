import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { sourceChild, sourceChildren } from "../../xml/parse";
import { serializeSourceTextActions } from "./serialize";
import type { OFDSetObjectActionsChange } from "../types";

/**
 * Replaces a drawing's click actions while preserving actions attached to other events.
 * @param base - Current source graph.
 * @param change - Drawing and click actions.
 * @param entries - Transaction entries.
 */
export function setSourceObjectActions(
  base: SourceBase,
  change: OFDSetObjectActionsChange,
  entries: Map<string, Uint8Array>
): void {
  const target = base.objects.get(change.key);
  if (!target?.object.editable) {
    throw new OFDSourceError("Actions require an editable drawing.");
  }

  const page = base.xml.get(target.object.pagePath)!;
  const element = target.element;
  const prefix = element.name.includes(":") ? element.name.split(":")[0] + ":" : "";
  const actions = sourceChild(element, "Actions");
  const retained = actions
    ? sourceChildren(actions, "Action")
        .filter(action => action.attributes.get("Event")?.value !== "CLICK")
        .map(action => page.text.slice(action.outerStart, action.outerEnd))
        .join("")
    : "";
  const written = serializeSourceTextActions(change.actions, prefix);
  const click = written ? written.slice(written.indexOf(">") + 1, written.lastIndexOf("</")) : "";
  const value = click || retained ? `<${prefix}Actions>${click}${retained}</${prefix}Actions>` : "";

  if (actions) {
    entries.set(
      target.object.pagePath,
      new TextEncoder().encode(
        applySourceEdits(page.text, [{ start: actions.outerStart, end: actions.outerEnd, value }])
      )
    );
  } else if (value) {
    const edit = element.selfClosing
      ? {
          start: element.outerStart,
          end: element.outerEnd,
          value: page.text
            .slice(element.outerStart, element.outerEnd)
            .replace(/\/>$/u, `>${value}</${element.name}>`)
        }
      : {
          start: element.children[0]?.outerStart ?? element.closeAt,
          end: element.children[0]?.outerStart ?? element.closeAt,
          value
        };
    entries.set(
      target.object.pagePath,
      new TextEncoder().encode(applySourceEdits(page.text, [edit]))
    );
  }
}
