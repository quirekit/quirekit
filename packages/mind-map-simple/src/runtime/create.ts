/// <reference path="../vendor/declarations.d.ts" />
import { mindMapRuntimeMessages } from "./locale";
import { readMindMapDocument } from "@quirekit/mind-map";
import { simpleLayouts, toSimpleTree } from "../codec/mapping";
import type { MindMapEditor, SimpleMindMapOptions } from "../types";
import { createMindMapController } from "./controller";
import { settleMindMapLayout } from "./layout";
import { projectMindMapAppearance, projectMindMapFoldControl } from "./appearance";
import { installSimpleForest } from "../vendor/forest";
import type { SimpleInstance, SimpleNode } from "../vendor/types";
import { MIND_MAP_TYPING_ATTRIBUTE } from "./input/target";
import { prepareMindMapImages } from "./images";
import { simpleMarkerIconGroup } from "../codec/markers/vendor";
import { simpleKindLabel } from "../codec/details";

/**
 * Lazily creates an isolated plain-text mind map after validating source and ownership.
 * @param options - Browser mount, canonical source and host callbacks.
 * @returns Editor ready for interaction and lossless source reads.
 */
export async function createSimpleMindMapEditor(options: SimpleMindMapOptions): Promise<MindMapEditor> {
  const text = mindMapRuntimeMessages(options.locale);
  const source = readMindMapDocument(options.document);
  options.signal?.throwIfAborted();
  const container = options.container;
  if (typeof document === "undefined" || container.ownerDocument !== document || !container.isConnected) {
    throw new Error("Mind map requires a connected container in the current document");
  }
  const { default: MindMap } = await import("simple-mind-map");
  await prepareMindMapImages(source);
  await document.fonts?.ready;
  options.signal?.throwIfAborted();
  const rect = container.getBoundingClientRect();
  if (!container.isConnected || rect.width <= 0 || rect.height <= 0) throw new Error("Mind map container must have positive dimensions");
  const mount = document.createElement("div");
  mount.dataset.quirekitMindMap = "";
  // WebKit rounds SVG glyph advances on high-density screens; geometric precision keeps the canvas
  // text as wide as the text overlay and the wrap measurement. Inherited by both.
  mount.style.cssText = "width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;position:relative;overscroll-behavior:contain;text-rendering:geometricPrecision;";
  mount.lang = options.locale ?? "zh-CN";
  mount.tabIndex = 0; mount.setAttribute("role", "application");
  mount.setAttribute("aria-label", options.label ?? text.canvas);
  container.append(mount);
  // Topic text is measured while the renderer is created, so its rules come first.
  mount.append(createMindMapEditStyle(document));
  let instance: SimpleInstance | undefined;
  let editRequest = 0;
  try {
    const mountRect = mount.getBoundingClientRect();
    if (mountRect.width <= 0 || mountRect.height <= 0) throw new Error("Mind map content area must have positive dimensions");
    instance = new MindMap({ el: mount, data: toSimpleTree(source, simpleKindLabel(options.topicKinds)), layout: simpleLayouts[source.layout],
      ...(options.appearance ? { themeConfig: projectMindMapAppearance(options.appearance), hoverRectColor: options.appearance.primary } : {}),
      ...projectMindMapFoldControl(options.appearance),
      readonly: options.readOnly ?? false, fit: true, customInnerElsAppendTo: mount,
      /** Keeps external navigation behind the host's explicit link action. */
      customHyperlinkJump: () => {},
      iconList: [simpleMarkerIconGroup],
      customNoteContentShow: {
        /** Notes are read and edited by the shared property panel. */ show() {},
        /** No vendor tooltip is mounted. */ hide() {},
      },
      customCheckEnableShortcut: () => false, enableAutoEnterTextEditWhenKeydown: false,
      openRealtimeRenderOnNodeTextEdit: true, enableDragModifyNodeWidth: false,
      // The runtime's own quick-add handles replace the renderer's leaf "+" button.
      isShowCreateChildBtnIcon: false,
      addHistoryOnInit: false, addHistoryTime: 0, maxHistoryCount: 100,
      textContentMargin: 6, hoverRectPadding: 4,
      defaultInsertSecondLevelNodeText: text.branch, defaultInsertBelowSecondLevelNodeText: text.child,
      selectTextOnEnterEditText: true,
      isDisableDrag: true, enableDblclickBackToRootNode: false, enableCtrlKeyNodeSelection: false,
      /** @param node - Requested editing target. @returns Whether its settled overlay is still current and permitted. */
      beforeTextEdit: async (node: SimpleNode) => {
        // A preceding Enter may still be replacing SVG text nodes. Measuring in
        // that interval returns a zero rectangle and opens the overlay at (0, 0).
        if (!instance || mount.inert) return false;
        const request = ++editRequest;
        await settleMindMapLayout(instance);
        return request === editRequest && mount.isConnected && !mount.inert && !instance.opt.readonly
          && instance.renderer.activeNodeList.includes(node);
      },
      errorHandler: (_code: string, error: unknown) => {
        if (mount.isConnected && !mount.inert) (options.onError ?? console.error)(error);
      },
    });
    installSimpleForest(instance);
    await settleMindMapLayout(instance);
    if (!mount.isConnected) throw new Error("Mind map container was detached during initialization");
    // The renderer records the undo baseline only in edit mode. Seed it for a read-only start too: otherwise
    // enabling editing records it then, reported as a document change that leaves an empty recovery draft.
    const readonly = instance.opt.readonly;
    instance.opt.readonly = false;
    try { instance.command.originAddHistory(); } finally { instance.opt.readonly = readonly; }
    options.signal?.throwIfAborted();
    return createMindMapController(instance, mount, source, options);
  } catch (error) {
    try { instance?.destroy(); } finally { mount.remove(); }
    throw error;
  }
}

/**
 * The default text selection disappears on topics filled with the highlight color, such as the
 * blue main topic; tint it with the topic's own text color so it shows on every fill.
 * @param owner - Document of the mount.
 * @returns Style element scoped to mind map text overlays.
 */
function createMindMapEditStyle(owner: Document): HTMLStyleElement {
  const style = owner.createElement("style");
  style.textContent = "[data-quirekit-mind-map] .smm-node-edit-wrap::selection,[data-quirekit-mind-map] .smm-node-edit-wrap ::selection"
    + "{background:color-mix(in srgb,currentColor 35%,transparent);color:inherit}"
    // The renderer measures copies of topic text outside the mount; without the mount's rendering mode
    // WebKit measures them narrower than they draw, and the marks after the text cover its end.
    + ".smm-text-node-wrap{text-rendering:geometricPrecision}"
    // At zero width Chromium treats the text as clipped away and returns the caret to its start.
    + `[${MIND_MAP_TYPING_ATTRIBUTE}]{position:absolute!important;width:1px!important;min-width:0!important;min-height:20px!important;margin:0!important;padding:0!important;`
    + "transform:none!important;overflow:hidden;white-space:pre;opacity:0;pointer-events:none}";
  return style;
}
