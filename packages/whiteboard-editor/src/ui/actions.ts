import { createTheme } from "@quirekit/ui";
import type { WhiteboardActionsHandle, WhiteboardPreviewActions } from "@quirekit/whiteboard";
import { readWhiteboardLocale, whiteboardMessages } from "../locale/resolve";
import { downloadWhiteboardPreview } from "./preview";
import type { WhiteboardActionsProjection } from "./types";

/**
 * @param container - Preview toolbar slot inside the owning editor.
 * @param initial - Captured source, permission and host callbacks.
 * @param render - Projects the same guarded actions into either native renderer.
 * @returns A binding that observes only the active preview's locale and color scheme.
 */
export function bindWhiteboardActions(container: HTMLElement, initial: WhiteboardPreviewActions,
  render: (projection: WhiteboardActionsProjection) => void): WhiteboardActionsHandle {
  const owner = container.ownerDocument;
  const languageRoot = container.closest("[lang]") ?? owner.documentElement;
  const themeRoot = container.closest<HTMLElement>("[data-qk-scheme]") ?? owner.documentElement;
  let current: WhiteboardPreviewActions | undefined = initial;

  /** Reuse the captured document without mounting the whiteboard engine or subscribing to editor changes. */
  function publish(): void {
    if (!current) return;
    const actions = current, locale = readWhiteboardLocale(container), text = whiteboardMessages(locale);
    const theme = createTheme({scheme:themeRoot.dataset.qkScheme === "dark" ? "dark" : "light"});
    render({locale,theme,label:text.actions,items:[
      {value:"edit",text:text.edit,label:text.editBoard,icon:"edit",disabled:actions.readOnly},
      {value:"rename",text:text.rename,label:text.renameBoard,icon:"type",disabled:actions.readOnly},
      {value:"png",text:text.image,label:text.exportPreview,icon:"image",disabled:!actions.document.preview},
    ], execute(value) {
      if (actions !== current) return;
      if (value === "png") downloadWhiteboardPreview(owner,actions.document);
      else if (!actions.readOnly && value === "edit") actions.edit();
      else if (!actions.readOnly && value === "rename") actions.rename();
    }});
  }

  const observer = new owner.defaultView!.MutationObserver(publish);
  for (const root of new Set([languageRoot,themeRoot])) observer.observe(root,{attributes:true,attributeFilter:["lang","data-qk-scheme"]});
  publish();
  return {
    /** @param next - The node view or Markdown source has supplied a new target. */
    update(next) { if (current) { current = next; publish(); } },
    /** Any delayed toolbar event is invalid after focus or the node is removed. */
    destroy() { current = undefined; observer.disconnect(); }
  };
}
