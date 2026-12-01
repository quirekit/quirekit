import type { MindMapAnnotation, MindMapRelation, MindMapRelationControl } from "@quirekit/mind-map";
import type { SimpleInstance } from "../../vendor/types";
import { annotationGeometry } from "./geometry";
import { nearestAnnotationSide, type AnnotationPoint } from "./placement";
import type { AnnotationRelationCurve } from "./relation";

/** Handle size in CSS pixels; constant at every zoom. */
const SIZE = 10;
type HandleKind = "from" | "to" | "startControl" | "endControl";

/** Instance-owned inputs of the relation handles. */
export interface MindMapRelationHandleOptions {
  /** Translated control layer that hosts the handles. */ readonly overlay: HTMLElement;
  /** @returns Selected annotation identity, or null. */ selected(): string | null;
  /** @param id - Relation. @returns Its curve as last drawn. */ curve(id: string): AnnotationRelationCurve | undefined;
  /** @param preview - Unsaved relation drawn in place of the saved one. */ render(preview?: MindMapAnnotation): void;
  /** @returns Whether editing is unavailable (read-only, composing or busy). */ blocked(): boolean;
  /** @param relation - Relation with its new edges or handles. @returns One undoable update. */ save(relation: MindMapRelation): Promise<void>;
  /** @param reason - Failure of a save. */ report(reason: unknown): void;
}

/**
 * Shows the editing handles of the selected relation, like design-oriented mind map tools: a round
 * handle at each end, dragged to another edge of its topic, and a square handle for each end's curve
 * handle, joined to its end by a guide line. Dragging previews the curve and releasing saves it once.
 * @param instance - Owned renderer. @param options - Overlay, selection, drawing and saving.
 * @returns Refresh after selection, layout or view changes, and cleanup.
 */
export function bindMindMapRelationHandles(instance: SimpleInstance, options: MindMapRelationHandleOptions) {
  const owner = options.overlay.ownerDocument, svgNs = "http://www.w3.org/2000/svg";
  const guides = owner.createElementNS(svgNs, "svg");
  guides.setAttribute("style", "position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;display:none;");
  const lines = [0, 1].map(() => {
    const line = owner.createElementNS(svgNs, "line");
    line.setAttribute("stroke", "var(--qk-mind-accent,#4855ec)"); line.setAttribute("stroke-width", "1");
    guides.append(line); return line;
  });
  const handles = new Map<HandleKind, HTMLDivElement>();
  for (const kind of ["from", "to", "startControl", "endControl"] as const) {
    const handle = owner.createElement("div"), round = kind === "from" || kind === "to";
    handle.dataset.qkMindRelationHandle = kind;
    handle.style.cssText = `position:absolute;width:${SIZE}px;height:${SIZE}px;margin:${-SIZE / 2}px 0 0 ${-SIZE / 2}px;box-sizing:border-box;display:none;`
      + `pointer-events:auto;cursor:${round ? "grab" : "move"};border:2px solid var(--qk-mind-accent,#4855ec);background:var(--qk-mind-surface,#fff);`
      + `border-radius:${round ? "50%" : "2px"};box-shadow:0 1px 2px rgb(0 0 0 / .2);`;
    handle.addEventListener("pointerdown", event => drag(kind, event));
    handles.set(kind, handle);
  }
  options.overlay.append(guides, ...handles.values());
  let preview: MindMapRelation | undefined;
  /** @returns Selected relation as saved, or undefined. */
  function relation(): MindMapRelation | undefined {
    const id = options.selected();
    const item = id ? instance.renderer.renderTree.data._quirekitAnnotations?.find(entry => entry.id === id) : undefined;
    return item?.kind === "relation" ? item : undefined;
  }
  /** Places the handles and guides on the selected relation's curve at the current zoom. */
  function refresh(): void {
    const item = preview ?? relation(), curve = item ? options.curve(item.id) : undefined;
    const visible = !!curve;
    guides.style.display = visible ? "block" : "none";
    handles.forEach(handle => { handle.style.display = visible ? "block" : "none"; });
    if (!visible) return;
    const scale = instance.view.scale, at = (point: AnnotationPoint) => ({ x: point.x * scale, y: point.y * scale });
    const points: Record<HandleKind, AnnotationPoint> = { from: at(curve.start), to: at(curve.end), startControl: at(curve.startControl), endControl: at(curve.endControl) };
    handles.forEach((handle, kind) => { handle.style.left = `${points[kind].x}px`; handle.style.top = `${points[kind].y}px`; });
    [[points.from, points.startControl], [points.to, points.endControl]].forEach(([a, b], index) => {
      const line = lines[index]!;
      line.setAttribute("x1", String(a!.x)); line.setAttribute("y1", String(a!.y)); line.setAttribute("x2", String(b!.x)); line.setAttribute("y2", String(b!.y));
    });
  }
  /** @param kind - Dragged handle. @param down - Press on it. */
  function drag(kind: HandleKind, down: PointerEvent): void {
    const saved = relation(), curve = saved ? options.curve(saved.id) : undefined;
    if (!saved || !curve || options.blocked() || down.button !== 0) return;
    down.preventDefault();
    const handle = handles.get(kind)!, mount = options.overlay.parentElement!;
    mount.focus({ preventScroll: true });
    handle.setPointerCapture(down.pointerId);
    const geometry = annotationGeometry(instance), source = geometry.get(saved.from)?.node, target = geometry.get(saved.to)?.node;
    if (!source || !target) return;
    // Dragging fixes the shape: both edges and both handles become explicit, relative to topic centres.
    const centre = (rect: typeof source) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const base: MindMapRelation = { ...saved, fromSide: curve.fromSide, toSide: curve.toSide ?? saved.toSide ?? "left",
      controls: saved.controls ?? [{ x: curve.startControl.x - centre(source).x, y: curve.startControl.y - centre(source).y },
        { x: curve.endControl.x - centre(target).x, y: curve.endControl.y - centre(target).y }] };
    /** @param event - Pointer position. @returns The same point in world units. */
    const world = (event: PointerEvent) => {
      const rect = mount.getBoundingClientRect(), { scale, x, y } = instance.view;
      return { x: (event.clientX - rect.left - x) / scale, y: (event.clientY - rect.top - y) / scale };
    };
    /** @param event - Pointer move. */
    const move = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      const point = world(event), controls: MindMapRelationControl[] = [...base.controls!];
      if (kind === "from") preview = { ...base, fromSide: nearestAnnotationSide(source, point) };
      else if (kind === "to") preview = { ...base, toSide: nearestAnnotationSide(target, point) };
      else {
        const index = kind === "startControl" ? 0 : 1, anchor = centre(index ? target : source);
        controls[index] = { x: Math.round(point.x - anchor.x), y: Math.round(point.y - anchor.y) };
        preview = { ...base, controls: [controls[0]!, controls[1]!] };
      }
      options.render(preview); refresh();
    };
    /** @param event - Release, or lost capture when released outside the window; saves the dragged shape once. Cancel discards it. */
    const up = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      for (const type of ["pointermove", "pointerup", "pointercancel", "lostpointercapture"] as const) handle.removeEventListener(type, type === "pointermove" ? move : up);
      const result = preview; preview = undefined;
      if (result && event.type !== "pointercancel" && !options.blocked()) options.save(result).catch(options.report);
      else { options.render(); refresh(); }
    };
    handle.addEventListener("pointermove", move);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) handle.addEventListener(type, up);
  }
  return {
    refresh,
    /** Removes the handles and guides. */
    dispose(): void { guides.remove(); handles.forEach(handle => handle.remove()); },
  };
}
