import type { PresenceSelection } from "./types";

/**
 * Projects already measured line bands into a passive, clipped keyed DOM pool.
 * @param layer - Owned viewport overlay; geometry reads have finished.
 * @param nodes - Pool keyed by connection identity and visual segment index.
 * @param selections - Exact mounted client-space geometry.
 * @param clip - Visible viewport bounds in the same client space.
 */
export function syncPresenceSelections(layer: HTMLElement, nodes: Map<string, HTMLElement>,
  selections: readonly PresenceSelection[], clip: DOMRect): void {
  const active = new Set<string>();
  for (const selection of selections) {
    const peer = selection.participant;
    selection.rects.forEach((rect, index) => {
      const left = Math.max(clip.left, rect.x), top = Math.max(clip.top, rect.y);
      const right = Math.min(clip.right, rect.x + rect.width), bottom = Math.min(clip.bottom, rect.y + rect.height);
      if (right <= left || bottom <= top) return;
      const key = `${peer.id}:${index}`;
      active.add(key);
      let node = nodes.get(key);
      if (!node) {
        node = layer.ownerDocument.createElement("span");
        node.className = "qk-presence-selection";
        node.dataset.presenceId = peer.id;
        node.style.cssText = "position:absolute;pointer-events:none;opacity:.16";
        layer.prepend(node); nodes.set(key, node);
      }
      const color = /^#[\da-f]{6}$/iu.test(peer.color) ? peer.color : "#546e7a";
      Object.assign(node.style, { left: `${left - clip.left}px`, top: `${top - clip.top}px`,
        width: `${right - left}px`, height: `${bottom - top}px`, background: color });
    });
  }
  for (const [key, node] of nodes) if (!active.has(key)) { node.remove(); nodes.delete(key); }
}
