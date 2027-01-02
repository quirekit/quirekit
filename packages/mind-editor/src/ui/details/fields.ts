import type { MindMapDetailsPatch, MindMapTopicDetails } from "@quirekit/mind-map";
import type { MindMapEditor } from "@quirekit/mind-map-simple";
import { formatMindProperties } from "../files/properties";
import { focusMindPanelField } from "../focus";
import { readMindEditorImage } from "../image";
import type { MindEditorDetailRequest } from "./types";

/** @param source - Details for one selected topic. @param patch - Only the staged fields.
 * @returns Control values retaining explicit clears instead of restoring stale content. */
export function mindTopicFields(source: MindMapTopicDetails | null, patch: MindMapDetailsPatch) {
  const details = { ...source, ...patch };
  const kind = details.kind ?? "", reference = details.ref ?? "none", properties = formatMindProperties(details.props);
  return { kind, reference, properties, note: details.note ?? "", link: details.link ?? "",
    labels: [...(details.labels ?? [])], advanced: !!(kind || reference !== "none" || properties) };
}

/**
 * @param request - A fresh toolbar action, including repeats on the same topic.
 * @param panel - Mounted field region.
 * @param file - A hidden chooser invoked immediately while the user gesture is active.
 * @param expand - Reveal the advanced group before resolving the target.
 * @returns Focus handoff cleanup, or undefined for a native chooser.
 */
export function focusMindTopicField(request: MindEditorDetailRequest, panel: HTMLElement, file: HTMLInputElement | null | undefined, expand: () => void) {
  if (request.field === "image") { file?.click(); return; }
  if (["kind","ref","props"].includes(request.field)) expand();
  if (request.range) return selectMindTopicRange(panel, request.field, request.range, request.focus !== false);
  return focusMindPanelField(panel, () => {
    const field = panel.querySelector<HTMLElement>(`[data-mind-field="${request.field}"]`);
    const control = field?.matches("input,textarea,button") ? field : field?.querySelector<HTMLElement>("input:not([hidden],[type=hidden]),textarea") ?? field?.querySelector<HTMLElement>("button");
    control?.scrollIntoView({ block: "nearest", inline: "nearest" });
    // The tag field treats a toolbar press as leaving, although the toolbar keeps the caret here: enter it again.
    if (request.field === "labels" && control && control === panel.ownerDocument.activeElement) control.blur();
    return control ?? null;
  });
}

/**
 * Selects a range in a text field once the panel has mounted, scrolling the field to it.
 * @param panel - Mounted field region. @param field - Text property. @param range - UTF-16 range.
 * @param focus - Whether the field takes focus; without it the selection shows once the user moves there.
 * @returns Cleanup of the pending handoff.
 */
function selectMindTopicRange(panel: HTMLElement, field: string, range: { readonly start: number; readonly end: number }, focus: boolean) {
  const control = () => panel.querySelector<HTMLTextAreaElement | HTMLInputElement>(`[data-mind-field="${field}"] :is(textarea,input), textarea[data-mind-field="${field}"], input[data-mind-field="${field}"]`);
  const owner = panel.ownerDocument.defaultView!;
  const frame = owner.requestAnimationFrame(() => {
    const target = control();
    if (!target) return;
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (focus) target.focus({ preventScroll: true });
    target.setSelectionRange(range.start, range.end);
    // An unfocused field does not scroll to its selection; place the match's line near the top.
    const lines = target.value.slice(0, range.start).split("\n").length - 1, height = Number.parseFloat(owner.getComputedStyle(target).lineHeight) || 20;
    target.scrollTop = Math.max(0, (lines - 1) * height);
  });
  return () => owner.cancelAnimationFrame(frame);
}

/**
 * @param editor - Current workspace.
 * @param file - Browser-selected source, kept private until validation succeeds.
 * @param input - Mounted chooser that admitted the operation.
 * @param current - False after switching the panel, topic or encoder request.
 * @returns Completion of the current upload; abandoned decodes do not publish or report errors.
 */
export async function applyMindTopicImage(editor: Pick<MindMapEditor,"getState"|"setDetails">, file: File, input: HTMLInputElement,
  current: () => boolean): Promise<void> {
  const { selectedId, selectedCount, readOnly, composing } = editor.getState();
  if (!selectedId || selectedCount !== 1 || readOnly || composing) return;
  /** @returns Whether the result still belongs to the captured writable topic. */
  function admitted(): boolean {
    if (!input.isConnected || !current()) return false;
    const state = editor.getState();
    return !state.readOnly && !state.composing && state.selectedCount === 1 && state.selectedId === selectedId;
  }
  try {
    const image = await readMindEditorImage(file, input.ownerDocument);
    if (admitted()) await editor.setDetails({ image }, [selectedId]);
  } catch (reason) { if (admitted()) throw reason; }
}
