import { mindMapPreviewSource, type MindMapEmbed } from "@quirekit/mind-map";
import { bindImageSource, bindPreviewState, type ComponentViewRenderer, type MsfeEditor } from "@quirekit/msfe-core";
import type { MsfeMindMapOptions, MsfeMindMapPreviewProps } from "./types";
import { openMsfeMindMap } from "./session";

/** Pictures drawn for mind maps stored without a preview, by identity and revision, shared by every preview of them. */
const drawn = new Map<string, Promise<{ readonly dataUrl: string; readonly width: number; readonly height: number }>>();

/**
 * @param embed - Mind map stored without a preview.
 * @param render - Host renderer.
 * @returns The drawing of that revision, drawn once.
 */
function drawMissing(embed: MindMapEmbed, render: (document: MindMapEmbed["document"]) => Promise<{ readonly dataUrl: string; readonly width: number; readonly height: number }>) {
  const key = `${embed.id}:${embed.document.revision}`;
  let picture = drawn.get(key);
  if (!picture) {
    // Previews are built while the editor view is constructed; drawing starts once it is mounted.
    picture = Promise.resolve().then(() => render(embed.document));
    picture.catch(() => drawn.delete(key));
    drawn.set(key, picture);
    if (drawn.size > 32) drawn.delete(drawn.keys().next().value!);
  }
  return picture;
}

/**
 * @param editor - Mounted source owner. @param open - Product dialog composition. @param resolve - Host mapping of stored preview addresses.
 * @param render - Host renderer for mind maps stored without a preview.
 * @returns Lightweight preview without an inner editor.
 */
export function mindMapPreview(editor: MsfeEditor, open: MsfeMindMapOptions["open"], resolve?: MsfeMindMapOptions["resolve"], render?: MsfeMindMapOptions["render"]): ComponentViewRenderer<MsfeMindMapPreviewProps> {
  return ({ dom, props, requestMeasure }) => {
    const figure = dom.ownerDocument.createElement("figure"), image = dom.ownerDocument.createElement("img");
    figure.dataset.qkMindMap = "true"; figure.tabIndex = 0;
    figure.style.cssText = "margin:16px 0;border:1px solid var(--qk-color-border-subtle,#e2e8f0);border-radius:8px;overflow:hidden;background:white;cursor:pointer";
    image.style.cssText = "display:block;max-width:100%;max-height:460px;width:auto;height:auto;margin:auto;object-fit:contain";
    figure.append(image); dom.append(figure);
    const source = bindImageSource(image, resolve), state = bindPreviewState(figure, image);
    let current = props, anchor = editor.captureAnchor(props.range), first = true, ticket = 0;
    /** @param embed - Mind map to show; one without a preview is drawn by the host renderer when there is one. */
    function show(embed: MindMapEmbed): void {
      const drawing = ++ticket;
      state.loading(); source.set(mindMapPreviewSource(embed));
      if (embed.preview) { image.width = embed.preview.width; image.height = embed.preview.height; return; }
      if (!render) { state.failed(); return; }
      drawMissing(embed, document => render(document, editor)).then(picture => {
        if (drawing !== ticket) return;
        image.width = picture.width; image.height = picture.height; source.set(picture.dataUrl); requestMeasure();
      }, () => { if (drawing === ticket) { state.failed(); requestMeasure(); } });
    }
    /** @param next - Accepted semantic source. */
    function update(next: MsfeMindMapPreviewProps): void {
      if (current.mind !== next.mind) { anchor.release(); anchor = editor.captureAnchor(next.range); }
      const changed = current.mind !== next.mind || first;
      current = next; first = false;
      if (changed) show(next.mind);
      // The title and double-click hint stay accessible; host selection UI owns the visible actions.
      image.alt = next.mind.title; figure.setAttribute("aria-label", `${next.mind.title}${next.readOnly ? "" : " · 双击编辑"}`); requestMeasure();
    }
    /** @param event - Pointer or keyboard preview activation. */
    function activate(event: Event): void {
      if (event.type === "keydown" && (event as KeyboardEvent).key !== "Enter") return;
      const range = anchor.getRange();
      if (!range || !anchor.target() || current.readOnly) return;
      if (openMsfeMindMap(editor, open, range, current.mind)) { event.preventDefault(); event.stopPropagation(); }
    }
    figure.addEventListener("dblclick", activate); figure.addEventListener("keydown", activate); image.addEventListener("load", requestMeasure); image.addEventListener("error", requestMeasure); update(props);
    return { update,
      /** @returns Preview interaction never becomes source text input. */
      ignoreEvent: () => true,
      /** Releases the source anchor and every native listener. */
      destroy() { ticket++; source.destroy(); state.destroy(); anchor.release(); figure.removeEventListener("dblclick", activate); figure.removeEventListener("keydown", activate); image.removeEventListener("load", requestMeasure); image.removeEventListener("error", requestMeasure); figure.remove(); }
    };
  };
}
