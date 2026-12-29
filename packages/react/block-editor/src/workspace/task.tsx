import type { BlockTaskRenderer } from "@quirekit/block-editor/controls";
import { QuireCheckbox } from "@quirekit/ui-react";
import { createRoot } from "react-dom/client";

/** @param element - Retained marker slot. @param props - Canonical task state. @returns A controlled React task checkbox. */
export const mountBlockTaskCheckbox: BlockTaskRenderer = (element, props) => {
  const root = createRoot(element);
  /** @param label - Current accessible action name. */
  function render(label: string) {
    root.render(<QuireCheckbox className="qk-prose-task-marker" style={{ inlineSize: element.style.minWidth }} {...props} label={label}>
      <span className="sr-only">{label}</span>
    </QuireCheckbox>);
  }
  render(props.label);
  // The editor may destroy widgets while React is committing a workspace change.
  return { updateLabel: render, destroy: () => queueMicrotask(() => root.unmount()) };
};
