import type { App } from "vue";
import type { WhiteboardActionsMount } from "@quirekit/whiteboard";
import { v4 as uuidv4 } from "uuid";
import { bindWhiteboardActions } from "../ui/actions";
import type { WhiteboardActionsProjection } from "../ui/types";

/** @param container - Active preview slot. @param initial - Source actions. @returns Lazy Vue renderer for the shared snapshot. */
export const mountWhiteboardActions: WhiteboardActionsMount<HTMLElement> = (container, initial) => {
  let app: App | undefined, alive = true;
  let latest: WhiteboardActionsProjection;
  let render = (value: WhiteboardActionsProjection) => { latest = value; };
  const binding = bindWhiteboardActions(container,initial,value => render(value));
  void Promise.all([import("vue"), import("../vue/actions.vue")]).then(([{ createApp, h, shallowRef }, { default: WhiteboardActions }]) => {
    if (!alive) return;
    const model = shallowRef(latest);
    render = value => { model.value = value; };
    app = createApp({render:() => h(WhiteboardActions,{model:model.value})});
    app.config.idPrefix = `whiteboard-actions-${uuidv4()}`;
    app.mount(container);
  }).catch(error => { if (alive) container.ownerDocument.defaultView?.reportError(error); });
  return {
    update:binding.update,
    /** Prevents a late import from remounting a released toolbar. */
    destroy() { if (!alive) return; alive = false; binding.destroy(); app?.unmount(); }
  };
};
