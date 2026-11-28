import type { SourceXml } from "../xml/types";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit } from "../xml/types";

/**
 * Plans the page edit that paints new drawings beneath or above everything else on a page: first in its first content
 * layer, or last in its last one. A page without a usable layer gets a new one with the given ID.
 * @param page - Page XML.
 * @param back - Whether to paint beneath.
 * @param fragments - Serialized drawings.
 * @param layerId - ID a new layer takes.
 * @returns Page edit, and whether the layer ID was used.
 */
export function sourcePagePlacementEdit(
  page: SourceXml,
  back: boolean,
  fragments: string,
  layerId: number
): { readonly edit: SourceEdit; readonly createdLayer: boolean } {
  const content = sourceChild(page.root, "Content");
  const layers = content ? sourceChildren(content, "Layer") : [];
  const layer = back ? layers[0] : layers.at(-1);

  if (layer && !layer.selfClosing) {
    const at = back ? layer.contentAt : layer.closeAt;
    return { edit: { start: at, end: at, value: fragments }, createdLayer: false };
  }

  const created = `<ofd:Layer xmlns:ofd="${ofdNamespace}" ID="${layerId}">${fragments}</ofd:Layer>`;

  if (content && !content.selfClosing) {
    const at = back ? content.contentAt : content.closeAt;
    return { edit: { start: at, end: at, value: created }, createdLayer: true };
  }

  const before = page.root.children.find(
    child => child.namespace === ofdNamespace && child.localName === "Actions"
  );
  const at = content ? content.outerStart : (before?.outerStart ?? page.root.closeAt);
  return {
    edit: {
      start: at,
      end: content ? content.outerEnd : at,
      value: `<ofd:Content xmlns:ofd="${ofdNamespace}">${created}</ofd:Content>`
    },
    createdLayer: true
  };
}
