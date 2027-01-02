import { measurePresenceCarets, measurePresenceSelections } from "./geometry";
import { syncPresenceSelections } from "./selection";
import type { PresenceLayer, PresenceLayerOptions, PresenceSnapshot } from "./types";

/**
 * Mounts passive remote ranges and caret/name labels shared by collaboration providers.
 * @param options - Mounted geometry and viewport authorities.
 * @returns A provider-neutral update/destroy lifecycle.
 */
export function mountPresenceLayer(options: PresenceLayerOptions): PresenceLayer {
  const { view, viewport } = options;
  const document = viewport.ownerDocument;
  const window = document.defaultView!;
  const layer = document.createElement("div");
  layer.className = "qk-presence-layer";
  layer.setAttribute("aria-hidden", "true");
  // Beside the viewport, so hiding the document hides the carets and page-level panels stay above them.
  layer.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;overflow:hidden;z-index:5;contain:layout style paint";
  (options.container ?? viewport.parentElement ?? document.body).append(layer);
  const place = { left: 0, top: 0 };
  const nodes = new Map<string, HTMLElement>();
  const ranges = new Map<string, HTMLElement>();
  let snapshot: PresenceSnapshot | null = null;
  let geometryDocument = view.state.doc;
  let frame: number | undefined;
  let disposed = false;

  /** Reads all client geometry first, then performs keyed presentation writes. */
  function render(): void {
    frame = undefined;
    if (disposed) return;
    // Core acceptance precedes mounted commit. Keep the previous matching presentation until
    // the new geometry publishes, rather than querying old geometry with new document anchors.
    if (view.onGeometryUpdate && geometryDocument !== view.state.doc) {
      // Withdrawal/deletion remains authoritative even while presentation is waiting for layout.
      const peers = snapshot?.participants ?? [];
      const carets = new Set(peers.filter(peer => peer.selection).map(peer => peer.id));
      const selections = new Set(peers.filter(peer => peer.selection && (peer.ranges !== undefined || peer.selection.anchor !== peer.selection.head)).map(peer => peer.id));
      for (const [id, node] of nodes) if (!carets.has(id)) { node.remove(); nodes.delete(id); }
      for (const [key, node] of ranges) if (!selections.has(node.dataset.presenceId!)) { node.remove(); ranges.delete(key); }
      return;
    }
    const clip = viewport.getBoundingClientRect();
    const current = layer.getBoundingClientRect();
    const carets = measurePresenceCarets(view, snapshot);
    const selections = measurePresenceSelections(view, snapshot);
    // The containing block belongs to the host; correcting by the measured gap works for any of them.
    place.left += clip.left - current.left;
    place.top += clip.top - current.top;
    Object.assign(layer.style, { left: `${place.left}px`, top: `${place.top}px`, width: `${clip.width}px`, height: `${clip.height}px` });
    syncPresenceSelections(layer, ranges, selections, clip);
    const active = new Set<string>();
    for (const caret of carets) {
      if (caret.left < clip.left || caret.left > clip.right || caret.top + caret.height < clip.top || caret.top > clip.bottom) continue;
      const peer = caret.participant;
      active.add(peer.id);
      let node = nodes.get(peer.id);
      if (!node) {
        node = document.createElement("span");
        node.className = "qk-presence-caret";
        node.dataset.presenceId = peer.id;
        node.style.cssText = "position:absolute;border-left:2px solid;pointer-events:none";
        const label = document.createElement("span");
        label.className = "qk-presence-label";
        label.style.cssText = "position:absolute;left:-2px;bottom:100%;padding:2px 5px;border-radius:3px 3px 3px 0;color:white;font:11px/16px system-ui;white-space:nowrap";
        node.append(label); layer.append(node); nodes.set(peer.id, node);
      }
      const color = /^#[\da-f]{6}$/iu.test(peer.color) ? peer.color : "#546e7a";
      node.dataset.presenceActivity = peer.activity;
      Object.assign(node.style, { left: `${caret.left - clip.left}px`, top: `${caret.top - clip.top}px`, height: `${caret.height}px`, borderColor: color });
      const label = node.firstElementChild as HTMLElement;
      label.style.background = color;
      label.textContent = options.label?.(peer) ?? peer.name;
    }
    for (const [id, node] of nodes) if (!active.has(id)) { node.remove(); nodes.delete(id); }
  }

  /** Coalesces presentation invalidations without delaying document or selection acceptance. */
  function schedule(): void { if (!disposed && frame === undefined) frame = window.requestAnimationFrame(render); }
  const release = view.onGeometryUpdate?.(() => { geometryDocument = view.state.doc; schedule(); });
  document.addEventListener("scroll", schedule, true);
  window.addEventListener("resize", schedule);
  const observer = new window.ResizeObserver(schedule);
  observer.observe(viewport);
  return {
    update(value) { snapshot = value; schedule(); },
    destroy() {
      if (disposed) return;
      disposed = true;
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      release?.(); observer.disconnect();
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      layer.remove(); nodes.clear(); ranges.clear(); snapshot = null;
    }
  };
}
