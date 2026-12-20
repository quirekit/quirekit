import { flowchartPreviewSource, type FlowchartEmbed } from "@quirekit/flowchart";
import { bindImageSource, bindPreviewState, type ComponentViewRenderer, type MsfeEditor } from "@quirekit/msfe-core";
import type { MsfeFlowchartOptions, MsfeFlowchartPreviewProps } from "./types";
import { openMsfeFlowchart } from "./session";

/** Pictures drawn for flowcharts stored without a preview, by identity and revision, shared by every preview of them. */
const drawn = new Map<string, Promise<{ readonly dataUrl: string; readonly width: number; readonly height: number }>>();

/**
 * @param embed - Flowchart stored without a preview.
 * @param render - Host renderer.
 * @returns The drawing of that revision, drawn once.
 */
function drawMissing(embed: FlowchartEmbed, render: (document: FlowchartEmbed["document"]) => Promise<{ readonly dataUrl: string; readonly width: number; readonly height: number }>) {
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
 * @param render - Host renderer for flowcharts stored without a preview.
 * @returns Lightweight preview without an inner editor.
 */
export function flowchartPreview(editor: MsfeEditor, open: MsfeFlowchartOptions["open"], resolve?: MsfeFlowchartOptions["resolve"], render?: MsfeFlowchartOptions["render"]): ComponentViewRenderer<MsfeFlowchartPreviewProps> {
  return ({ dom, props, requestMeasure }) => {
    const figure = dom.ownerDocument.createElement("figure"), image = dom.ownerDocument.createElement("img");
    figure.dataset.qkFlowchart = "true"; figure.tabIndex = 0;
    figure.style.cssText = "margin:16px 0;border:1px solid var(--qk-color-border-subtle,#e2e8f0);border-radius:8px;overflow:hidden;background:white;cursor:pointer";
    image.style.cssText = "display:block;max-width:100%;max-height:460px;width:auto;height:auto;margin:auto;object-fit:contain";
    figure.append(image); dom.append(figure);
    const source = bindImageSource(image, resolve), state = bindPreviewState(figure, image);
    let current = props, anchor = editor.captureAnchor(props.range), first = true, ticket = 0;
    /** @param embed - Flowchart to show; one without a preview is drawn by the host renderer when there is one. */
    function show(embed: FlowchartEmbed): void {
      const drawing = ++ticket;
      state.loading(); source.set(flowchartPreviewSource(embed));
      if (embed.preview) { image.width = embed.preview.width; image.height = embed.preview.height; return; }
      if (!render) { state.failed(); return; }
      drawMissing(embed, document => render(document, editor)).then(picture => {
        if (drawing !== ticket) return;
        image.width = picture.width; image.height = picture.height; source.set(picture.dataUrl); requestMeasure();
      }, () => { if (drawing === ticket) { state.failed(); requestMeasure(); } });
    }
    /** @param next - Accepted semantic source. */
    function update(next: MsfeFlowchartPreviewProps): void {
      if (current.flow !== next.flow) { anchor.release(); anchor = editor.captureAnchor(next.range); }
      const changed = current.flow !== next.flow || first;
      current = next; first = false;
      if (changed) show(next.flow);
      // The title and double-click hint stay accessible; host selection UI owns the visible actions.
      image.alt = next.flow.title; figure.setAttribute("aria-label", `${next.flow.title}${next.readOnly ? "" : " · 双击编辑"}`); requestMeasure();
    }
    /** @param event - Pointer or keyboard preview activation. */
    function activate(event: Event): void {
      if (event.type === "keydown" && (event as KeyboardEvent).key !== "Enter") return;
      const range = anchor.getRange();
      if (!range || !anchor.target() || current.readOnly) return;
      if (openMsfeFlowchart(editor, open, range, current.flow)) { event.preventDefault(); event.stopPropagation(); }
    }
    figure.addEventListener("dblclick", activate); figure.addEventListener("keydown", activate); image.addEventListener("load", requestMeasure); image.addEventListener("error", requestMeasure); update(props);
    return { update, ignoreEvent: () => true,
      destroy() { ticket++; source.destroy(); state.destroy(); anchor.release(); figure.removeEventListener("dblclick", activate); figure.removeEventListener("keydown", activate); image.removeEventListener("load", requestMeasure); image.removeEventListener("error", requestMeasure); figure.remove(); }
    };
  };
}
