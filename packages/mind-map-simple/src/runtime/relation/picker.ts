import type { SimpleInstance, SimpleNode } from "../../vendor/types";
import { annotationElement, drawAnnotationRelationCurve } from "../annotations/drawing";
import { annotationGeometry } from "../annotations/geometry";
import { nearestAnnotationSide } from "../annotations/placement";
import { annotationRelationCurve } from "../annotations/relation";
import type { MindMapAnchorSide } from "@quirekit/mind-map";
import { mindMapHits } from "../gestures/selection";

/** Canvas inputs consumed while a relation target is being chosen. */
const CAPTURED = ["pointerdown", "mousedown", "mouseup", "click", "dblclick", "contextmenu"] as const;

/**
 * Lets the user choose the end of a relation by clicking, like design-oriented mind map tools: the
 * relation's curve follows the pointer from the source topic; over a topic, the arrow snaps to the
 * midpoint of the edge nearest the pointer and that topic is outlined. Clicking another topic resolves
 * its identity and that edge; clicking empty canvas, the source itself or pressing Escape resolves null.
 * The preview lives in the drawing, so it pans and zooms with the topics.
 * @param instance - Owned renderer. @param mount - Canvas boundary. @param source - Starting topic.
 * @param signal - Ends the choice early (editor closed or another command started).
 * @returns Chosen target and the edge its arrow attaches to, or null when cancelled.
 */
export function pickMindMapRelationTarget(instance: SimpleInstance, mount: HTMLElement, source: SimpleNode,
  signal: AbortSignal): Promise<{ readonly id: string; readonly side: MindMapAnchorSide } | null> {
  return new Promise((resolve) => {
    const owner = mount.ownerDocument.defaultView ?? window, listeners = new AbortController();
    const accent = getComputedStyle(mount).getPropertyValue("--qk-mind-accent").trim() || "#4855ec";
    const layer = annotationElement(instance.draw.node, "g", { "data-qk-mind-relation-picker": "", "pointer-events": "none" });
    const curve = annotationElement(layer, "g");
    const outline = annotationElement(layer, "rect", { fill: "none", stroke: accent, "stroke-width": 2, rx: 8, visibility: "hidden" });
    // Layout does not change while choosing; one geometry pass serves every pointer move.
    const geometry = annotationGeometry(instance), from = geometry.get(String(source.getData("uid")))?.node
      ?? { x: source.left, y: source.top, width: source.width, height: source.height };
    let pointer: { clientX: number; clientY: number } | undefined, settled = false;
    mount.style.cursor = "crosshair";
    /** @returns Pointer in world units and the topic under it, other than the source. */
    function locate() {
      if (!pointer) return undefined;
      const rect = mount.getBoundingClientRect(), { scale, x, y } = instance.view;
      const world = { x: (pointer.clientX - rect.left - x) / scale, y: (pointer.clientY - rect.top - y) / scale };
      const hit = mindMapHits(instance).find(item => item.node !== source && world.x >= item.x && world.x <= item.x + item.width
        && world.y >= item.y && world.y <= item.y + item.height);
      return { world, hit, side: hit ? nearestAnnotationSide(hit, world) : undefined };
    }
    /** Redraws the preview line toward the pointer, snapping to a hovered topic's center. */
    function draw(): void {
      const found = locate();
      if (!found) return;
      const { world, hit, side } = found;
      const target = hit ? { x: hit.x, y: hit.y, width: hit.width, height: hit.height } : { ...world, width: 0, height: 0 };
      const others = hit ? [...geometry.entries()].filter(([id]) => id !== hit.id && geometry.get(id)?.node !== from).map(([, topic]) => topic.node) : [];
      curve.replaceChildren(); drawAnnotationRelationCurve(curve, annotationRelationCurve(side ? { toSide: side } : {}, from, target, others, null), accent);
      outline.setAttribute("visibility", hit ? "visible" : "hidden");
      if (hit) {
        outline.setAttribute("x", String(hit.x - 4)); outline.setAttribute("y", String(hit.y - 4));
        outline.setAttribute("width", String(hit.width + 8)); outline.setAttribute("height", String(hit.height + 8));
      }
    }
    /** @param choice - Chosen target and edge, or null. @param pressed - Ended by a canvas press whose mouseup and click must not reach the canvas. */
    function finish(choice: { readonly id: string; readonly side: MindMapAnchorSide } | null, pressed = false): void {
      if (settled) return;
      settled = true; layer.remove(); mount.style.cursor = "";
      instance.off("view_data_change", draw);
      if (pressed) owner.setTimeout(() => listeners.abort(), 500); else listeners.abort();
      resolve(choice);
    }
    /** @param event - Canvas input while choosing; it never reaches selection or drag handling. */
    function capture(event: Event): void {
      if (!mount.contains(event.target as Node)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.type === "click" && settled) { listeners.abort(); return; }
      if (event.type !== "pointerdown" || settled) return;
      pointer = event as PointerEvent;
      const found = locate();
      finish(found?.hit && found.side ? { id: found.hit.id, side: found.side } : null, true);
    }
    for (const type of CAPTURED) owner.addEventListener(type, capture, { capture: true, signal: listeners.signal });
    owner.addEventListener("pointermove", (event) => { pointer = event; draw(); }, { signal: listeners.signal });
    owner.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || settled) return;
      event.preventDefault(); event.stopImmediatePropagation(); finish(null);
    }, { capture: true, signal: listeners.signal });
    instance.on("view_data_change", draw);
    signal.addEventListener("abort", () => finish(null), { once: true, signal: listeners.signal });
  });
}
