import { mindMapRuntimeMessages } from "../locale";
import type { SimpleInstance } from "../../vendor/types";
import type { MindMapDropTarget, MindMapHit } from "./types";

/**
 * Creates a transient gesture layer outside the document SVG and export bounds.
 * @param mount - Owned clipping boundary.
 * @param instance - Current viewport.
 * @param moving - Visible nodes in dragged subtrees; empty for marquee selection.
 * @returns Lightweight rectangle/ghost updates and cleanup.
 */
export function createMindMapGesturePreview(mount: HTMLElement, instance: SimpleInstance, moving: readonly MindMapHit[]) {
  const layer = document.createElement("div"); layer.dataset.mindGesture = moving.length ? "drag" : "marquee";
  layer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:10;overflow:hidden;";
  const rect = document.createElement("div");
  rect.style.cssText = "position:absolute;box-sizing:border-box;border:1px solid var(--qk-mind-accent,#4855ec);background:color-mix(in srgb,var(--qk-mind-accent,#4855ec) 16%,transparent);display:none;";
  const marker = document.createElement("div"); marker.dataset.mindDropMarker = "";
  marker.style.cssText = "position:absolute;border-radius:2px;background:var(--qk-mind-accent,#4855ec);box-shadow:0 0 0 1px var(--qk-mind-surface,#fff);display:none;";
  const label = document.createElement("div");
  label.style.cssText = "position:absolute;top:16px;left:50%;transform:translateX(-50%);padding:8px 14px;max-width:calc(100% - 24px);box-sizing:border-box;border:1px solid var(--qk-mind-accent,#4855ec);border-radius:6px;background:var(--qk-color-surface-page,#fff);color:var(--qk-color-text-primary,#172033);font:13px sans-serif;text-align:center;overflow-wrap:anywhere;";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:.65;";
  const group = document.createElementNS(svg.namespaceURI, "g");
  moving.forEach(hit => hit.node._lines.forEach(line => group.append(line.node.cloneNode(true))));
  moving.forEach(hit => {
    const clone = hit.node.group?.node.cloneNode(true) as SVGGElement | undefined;
    if (clone) { clone.classList.remove("active", "smm-node"); clone.querySelectorAll(".smm-expand-btn").forEach(button => button.remove()); group.append(clone); }
  });
  // Dashed connector from the chosen parent to the pointer, as the new branch line would run.
  const connector = document.createElementNS("http://www.w3.org/2000/svg", "path"); connector.dataset.mindDropConnector = "";
  connector.setAttribute("fill", "none"); connector.setAttribute("stroke", "var(--qk-mind-accent,#4855ec)");
  connector.setAttribute("stroke-width", "1.5"); connector.setAttribute("stroke-dasharray", "5 4"); connector.style.display = "none";
  const guides = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  guides.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible;"; guides.append(connector);
  svg.append(group); layer.append(rect);
  if (moving.length) { layer.append(svg, guides, marker, label); }
  mount.append(layer);
  /** @param target - Insertion edge of a stationary topic, projected from world coordinates. */
  function showMarker(target: Extract<MindMapDropTarget, { kind: "reorder" }>): void {
    const { x, y, scale } = instance.view, { hit, placement, axis } = target;
    const left = hit.x * scale + x, top = hit.y * scale + y;
    const width = hit.width * scale, height = hit.height * scale;
    const before = placement === "before";
    if (axis === "y") {
      Object.assign(marker.style, { display: "block", left: `${left - 4}px`, top: `${top + (before ? -7 : height + 5)}px`,
        width: `${width + 8}px`, height: "2px" });
    } else {
      Object.assign(marker.style, { display: "block", left: `${left + (before ? -7 : width + 5)}px`, top: `${top - 4}px`,
        width: "2px", height: `${height + 8}px` });
    }
  }
  return {
    /** @param x - Container left. @param y - Container top. @param width - Width. @param height - Height. */
    rectangle(x: number, y: number, width: number, height: number): void {
      Object.assign(rect.style, { display: "block", left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    },
    /** @param dx - World delta x. @param dy - World delta y. @param target - Current drop outcome. @param pointer - Container point of the pointer. */
    drag(dx: number, dy: number, target: MindMapDropTarget, pointer?: { x: number; y: number }): void {
      const { x, y, scale } = instance.view;
      connector.style.display = "none";
      if (target.kind === "attach" && target.anchor && pointer) {
        const ax = target.anchor.x * scale + x, ay = target.anchor.y * scale + y, mid = (ax + pointer.x) / 2;
        connector.setAttribute("d", `M${ax} ${ay}C${mid} ${ay} ${mid} ${pointer.y} ${pointer.x} ${pointer.y}`);
        connector.style.display = "";
      }
      group.setAttribute("transform", `translate(${x} ${y}) scale(${scale}) translate(${dx} ${dy})`);
      const text = mindMapRuntimeMessages(mount.lang);
      rect.style.display = "none"; marker.style.display = "none";
      if (target.kind === "reorder" || target.kind === "attach") {
        const { hit } = target;
        const message = target.kind === "attach" ? text.attach : target.placement === "before" ? text.insertBefore : text.insertAfter;
        label.textContent = message.replace("{topic}", () => String(hit.node.getData("text")));
        if (target.kind === "reorder") showMarker(target);
        else {
          this.rectangle(hit.x * scale + x - 4, hit.y * scale + y - 4, hit.width * scale + 8, hit.height * scale + 8);
          if (target.slot) showMarker({ kind: "reorder", ...target.slot });
        }
      } else {
        label.textContent = target.kind === "invalid" ? text.invalidDrop : target.kind === "float" ? text.detach : text.dragHint;
      }
    },
    /** Removes all transient projection elements. */ dispose(): void { layer.remove(); },
  };
}
