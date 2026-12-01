import type { SimpleInstance } from "../../vendor/types";
import { annotationGeometry } from "./geometry";
import type { MindMapAnnotation } from "@quirekit/mind-map";
import { annotationElement, drawMindMapAnnotation } from "./drawing";
import type { AnnotationRelationCurve } from "./relation";

/** @param instance - Owned renderer. @param mount - Input and theme boundary. @param selected - Annotation drawn with a halo.
 * @returns Redraw and idempotent cleanup for instance-local annotation layers and subscription. */
export function bindMindMapAnnotations(instance: SimpleInstance, mount: HTMLElement, selected: () => string | null = () => null) {
  const world = instance.draw.node;
  const underlay = annotationElement(world, "g", { "data-qk-mind-annotations": "back", "pointer-events": "none" });
  const overlay = annotationElement(world, "g", { "data-qk-mind-annotations": "front", "pointer-events": "none" });
  let closed = false;
  const curves = new Map<string, AnnotationRelationCurve>();
  /**
   * Reuses one completed layout; view transforms and selection changes do no annotation work.
   * @param preview - Unsaved version of one annotation drawn in place of the saved one, while a handle is dragged.
   */
  function render(preview?: MindMapAnnotation): void {
    if (closed) return;
    world.prepend(underlay); world.append(overlay); underlay.replaceChildren(); overlay.replaceChildren(); curves.clear();
    const entries = (instance.renderer.renderTree.data._quirekitAnnotations ?? []).map(item => preview?.id === item.id ? preview : item);
    if (!entries.length) return;
    const geometry = annotationGeometry(instance), style = getComputedStyle(mount);
    const primary = style.getPropertyValue("--qk-mind-accent").trim() || "#4855ec";
    const surface = style.getPropertyValue("--qk-mind-surface").trim() || "#ffffff";
    underlay.setAttribute("font-family", style.fontFamily); overlay.setAttribute("font-family", style.fontFamily);
    const current = selected();
    for (const item of entries) {
      const curve = drawMindMapAnnotation(item, geometry, item.kind === "boundary" ? underlay : overlay, primary, surface, item.id === current);
      if (curve) curves.set(item.id, curve);
    }
  }
  /** Redraws the saved annotations after a relayout. */
  const relayout = () => render();
  instance.on("node_tree_render_end", relayout); render();
  return {
    render,
    /** @param id - Relation. @returns Its curve as last drawn, in world units. */
    curve: (id: string) => curves.get(id),
    /** Removes the layers and the subscription. */
    dispose(): void { if (closed) return; closed = true; instance.off("node_tree_render_end", relayout); underlay.remove(); overlay.remove(); },
  };
}
