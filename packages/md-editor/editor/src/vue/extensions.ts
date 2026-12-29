import { openMdDataView } from "./data-view/open";
import DataViewInline from "./data-view/inline.vue";
import { openMdMindMapDialog } from "./mind-map/open";
import { openMdFlowchartDialog } from "./flowchart/open";
import { VueNodeViewRenderer, VueComponentViewRenderer } from "@quirekit/msfe-vue";
import type { MdEditorLocale } from "./types";
import type { AnyExtension } from "@quirekit/msfe-core";
import type { MdEditorExtensionOptions } from "../types";
import Task from "./controls/task.vue";
import Code from "./controls/code.vue";
import Disclosure from "./controls/disclosure.vue";
import HighlightIcon from "./highlight/icon.vue";
import HeadingFold from "./controls/heading-fold.vue";
import Preview from "./controls/preview.vue";
import Image from "./controls/image.vue";
import { openMdWhiteboardDialog, renameMdWhiteboard } from "./whiteboard/open";

import type { PreviewOptions } from "@quirekit/msfe-markdown-extras";
import { createMdControlExtensions } from "../workspace/extensions";
import type { MdControlRenderers, MdGraphicAdapters } from "../workspace/types";

/** Vue presenters for source-backed graphics. */
export const vueMdGraphics: MdGraphicAdapters = {
  render: VueComponentViewRenderer(DataViewInline), dataView: openMdDataView, flowchart: openMdFlowchartDialog,
  mindMap: openMdMindMapDialog, whiteboard: openMdWhiteboardDialog, rename: renameMdWhiteboard,
};

/** Native controls used by the public preset and the full workspace. */
export const vueMdControls: MdControlRenderers = {
  heading: VueComponentViewRenderer(HeadingFold), task: VueNodeViewRenderer(Task),
  code: VueNodeViewRenderer(Code), image: VueNodeViewRenderer(Image),
  disclosure: VueComponentViewRenderer(Disclosure), highlight: VueComponentViewRenderer(HighlightIcon),
  preview: VueComponentViewRenderer(Preview),
};

/** @param locale - Control language. @param options - Explicit feature and container overrides. @param edit - Host-owned preview editing dialog. @returns Product preset using the existing Vue/provider host. */
export function vueMdEditorExtensions(locale: MdEditorLocale, options: MdEditorExtensionOptions = {}, edit?: PreviewOptions["edit"]): readonly AnyExtension[] {
  return createMdControlExtensions(locale, vueMdControls, options, edit, vueMdGraphics);
}
