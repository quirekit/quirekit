import { createRoot } from "react-dom/client";
import { QuireIconProvider, quireIconRegistry, QuireLocaleProvider, QuireThemeProvider, QuireToolbar } from "@quirekit/ui-react";
import type { WhiteboardActionsMount } from "@quirekit/whiteboard";
import { bindWhiteboardActions } from "@quirekit/whiteboard-editor/controls";

export { createWhiteboardSceneRenderer } from "@quirekit/whiteboard-editor/controls";

/** @param container - Active board preview. @param initial - Host selection and permissions. @returns A native toolbar without an editor mount. */
export const mountWhiteboardActions: WhiteboardActionsMount<HTMLElement> = (container, initial) => {
  const root = createRoot(container);
  const binding = bindWhiteboardActions(container,initial,model => root.render(
    <QuireLocaleProvider locale={model.locale}><QuireThemeProvider theme={model.theme}><QuireIconProvider registry={quireIconRegistry}>
      <QuireToolbar label={model.label} items={model.items} preserveFocus variant="plain"
        onExecute={event => model.execute(event.value)}/>
    </QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>
  ));
  return {
    update:binding.update,
    /** The outer editor may remove the node while React is committing its own tree. */
    destroy() { binding.destroy(); queueMicrotask(() => root.unmount()); }
  };
};
