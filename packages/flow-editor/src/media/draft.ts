import { createFlowchartIcon, flowchartIconPaths, flowchartImageSourceRect, readFlowchartImage,
  type FlowchartIcon, type FlowchartImage, type FlowchartImageCrop } from "@quirekit/flowchart";
import { normalizeHexColor } from "@quirekit/ui";
import { flowEditorText } from "../locale/resolve";
import { flowIconNames } from "./icons";
import { importFlowImage } from "./import";
import type { FlowMediaDraft, FlowMediaRequest } from "./types";

const full = { top: 0, right: 0, bottom: 0, left: 0 } as const;
const sources = { "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"], "image/webp": [".webp"], "image/svg+xml": [".svg"] };

/**
 * One media draft per dialog. Only explicit confirmation mutates the graph.
 * @param request - Frozen target and initial tab.
 * @param dark - Initial appearance for generated icons.
 * @returns Draft, projection, source loading and validation.
 */
export function createFlowMediaDraft(request: FlowMediaRequest, dark: boolean) {
  const original = request.node?.image;
  const initial = { file: undefined, image: original, icon: undefined, alt: original?.alt ?? "",
    crop: original?.crop ?? full, cropping: false, cropReady: false, busy: false, error: "" };
  let state: FlowMediaDraft = { ...initial, tab: request.tab, color: dark ? "#CBD5E1" : "#475569",
    fit: original?.fit ?? "contain", locked: original?.lockAspectRatio ?? !request.node, composing: false };
  let pending: AbortController | undefined;
  const listeners = new Set<() => void>();

  /** @param values - Fields changed by one user gesture. */
  function update(values: Partial<FlowMediaDraft>): void {
    if (Object.entries(values).every(([key,value]) => state[key as keyof FlowMediaDraft] === value)) return;
    state = { ...state, ...values };
    for (const notify of listeners) notify();
  }

  /** @param notify - Framework subscriber. @returns Release of pending decode and state subscription. */
  function subscribe(notify: () => void) {
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
      if (!listeners.size) pending?.abort();
    };
  }

  /** @param reason - Decode or model validation failure. */
  function fail(reason: unknown): void {
    update({ error: reason instanceof Error ? reason.message : String(reason) });
  }

  /** @param file - Latest accepted file, or removal. @param document - Owner of the upload input. */
  async function upload(file: File | undefined, document: Document): Promise<void> {
    if (file === state.file) return;
    pending?.abort();
    if (!file) { update(initial); return; }
    const controller = pending = new AbortController();
    update({ file, busy: true, error: "" });
    try {
      const image = await importFlowImage(file, document, controller.signal);
      if (!controller.signal.aborted) update({ ...initial, file, image, alt: image.alt, crop: full });
    } catch (reason) {
      if (!controller.signal.aborted) { fail(reason); update({ busy: false }); }
    }
  }

  /** @param id - Built-in shape. @param label - Localized initial image description. */
  function choose(id: FlowchartIcon, label: string): void {
    pending?.abort();
    update({ ...initial, icon: id, alt: label, crop: full });
  }

  /** @param current - Original resource and frame controls. @param crop - Retained region. @returns Complete editable image. */
  function imageOf(current: FlowMediaDraft, crop = current.crop) {
    const { icon, color, image, fit, locked, alt } = current;
    const source = icon ? createFlowchartIcon(icon, normalizeHexColor(color) ?? "#475569", alt) : image;
    if (!source) return;
    const { width, height, dataUrl } = source;
    return { dataUrl, width, height, alt, fit, lockAspectRatio: locked,
      ...Object.values(crop).some(side => side !== 0) && { crop } };
  }

  /** @param current - Published draft. @returns Preview and submit state for either native renderer. */
  function project(current: FlowMediaDraft) {
    const image = imageOf(current);
    const frame = request.node ?? (image ? flowchartImageSourceRect(image) : { width: 1, height: 1 });
    return { image, frame, disabled: !image || current.busy || current.composing || (current.cropping && !current.cropReady) };
  }

  /**
   * Capture the cropper's live region, including changes pending a framework render.
   * @param crop - Current source region, absent outside the cropper.
   * @param apply - Optional commit. Without it only leave crop mode.
   * @returns Whether a validated image was accepted.
   */
  function finish(crop: FlowchartImageCrop | undefined, apply?: (image: FlowchartImage) => void): boolean {
    if (state.busy || state.composing || (state.cropping && (!state.cropReady || !crop))) return false;
    try {
      const image = imageOf(state, state.cropping ? crop : state.crop);
      if (!image) return false;
      const valid = readFlowchartImage(image);
      if (apply) apply(valid);
      else update({ crop: valid.crop ?? full, cropping: false, error: "" });
      return true;
    } catch (reason) { fail(reason); return false; }
  }

  return { read: () => state, subscribe, project, choose, upload, finish, sources,
    edit: (values: Partial<Pick<FlowMediaDraft,"alt" | "color" | "fit" | "locked" | "tab" | "composing" | "crop">>) => update(values),
    crop: () => update({ cropping: true, cropReady: false, error: "" }),
    ready: () => update({ cropReady: true, error: "" }),
    failed: (error: Error) => update({ cropReady: false, error: error.message }) };
}

/** @param locale - Active product language. @param color - Selected icon color. @returns Chooser entries in engine order. */
export function flowMediaIcons(locale: string, color: string) {
  const ink = normalizeHexColor(color) ?? "#475569";
  return (Object.keys(flowchartIconPaths) as FlowchartIcon[]).map(id => ({
    id, label: flowEditorText(locale, flowIconNames[id]), src: createFlowchartIcon(id, ink).dataUrl
  }));
}
