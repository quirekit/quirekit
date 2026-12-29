import type { BlockTaskRenderer } from "@quirekit/block-editor/controls";
import { quireIconRegistry } from "@quirekit/ui";
import { QuireCheckbox, QuireIconProvider } from "@quirekit/ui/vue";
import { createApp, createVNode, h, shallowRef } from "vue";
import { v4 as uuidv4 } from "uuid";
import { createBlockNumberingExtensions as createExtensions } from "./extension";

/** @param element - Retained list marker. @param props - Controlled task state. @returns A Vue task checkbox. */
const mountVueTask: BlockTaskRenderer = (element, props) => {
  const label = shallowRef(props.label);
  const app = createApp({
    /** @returns Shared control with its standard icon registry and prose geometry. */
    render() {
      return createVNode(QuireIconProvider, { registry: quireIconRegistry }, () => createVNode(QuireCheckbox, {
        class: "qk-prose-task-marker", style: { inlineSize: element.style.minWidth },
        checked: props.checked, readOnly: props.readOnly, label: label.value, "onUpdate:checked": props.onCheckedChange
      }, () => h("span", { class: "sr-only" }, label.value)));
    }
  });
  app.config.idPrefix = `block-task-${uuidv4()}`;
  app.mount(element);
  return { updateLabel: value => { label.value = value; }, destroy: () => app.unmount() };
};

/** @returns Canonical numbering with the default Vue control renderer. */
export function createBlockNumberingExtensions() { return createExtensions(mountVueTask); }
