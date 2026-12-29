import { readMindMapLink } from "@quirekit/mind-map";
import type { MindMapDetailField, MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";
import type { MindEditorDetailRequest, MindPanelTarget } from "./types";

const fields: readonly MindEditorDetailRequest["field"][] = ["image", "link", "note", "labels", "kind", "ref", "props"];
const panels: readonly MindPanelTarget["name"][] = ["files", "format", "details", "markers", "annotations"];

/**
 * @param state - Live selection and input ownership at activation.
 * @param current - Current panel name.
 * @param value - Toolbar or context command.
 * @param force - Bring an existing panel forward instead of toggling it.
 * @returns The next panel, null to close, false when unavailable or undefined for a command owned elsewhere.
 */
export function mindPanelTarget(state: Pick<MindMapEditorState,"busy"|"composing"|"readOnly"|"selectedId"|"selectedCount">,
  current: string | null, value: string, force = false): MindPanelTarget | null | false | undefined {
  if (value === "detail:marker" || value === "detail:flag") return { name: "markers" };
  if (value.startsWith("detail:")) {
    const field = fields.find(candidate => candidate === value.slice(7));
    if (!field) return;
    if (state.readOnly || state.busy || state.composing || state.selectedCount !== 1 || !state.selectedId) return false;
    return { name: "details", request: { field, topicId: state.selectedId } };
  }
  const name = panels.find(candidate => candidate === value);
  if (!name) return;
  return current === name && !force ? null : { name };
}

/** @param owner - The surface's browsing context. @param link - Source link, validated before leaving the editor. */
export function openMindTopicLink(owner: Document, link: string): void {
  owner.defaultView?.open(readMindMapLink(link), "_blank", "noopener,noreferrer");
}

/**
 * @param editor - Owner of the topic hit by the pointer.
 * @param field - Clicked visual mark.
 * @param owner - Mounted browser document.
 * @returns A field request, unless a link has already been followed.
 */
export function openMindTopicMark(editor: Pick<MindMapEditor,"getDetails"|"getState">, field: MindMapDetailField, owner: Document) {
  if (field !== "link") return mindPanelTarget(editor.getState(), null, "detail:" + field, true);
  const link = editor.getDetails()?.link;
  if (link) openMindTopicLink(owner, link);
  return undefined;
}
