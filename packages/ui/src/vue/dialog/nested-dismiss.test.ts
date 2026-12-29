// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick, reactive } from "vue";
import { expect, it, vi } from "vitest";
import DialogRoot from "./root.vue";
import DialogContent from "./content.vue";
import Menu from "../menu/menu.vue";
import MenuItem from "../menu/menu-item.vue";

it("keeps a modal open when the menu that opened it closes", async () => {
  const state = reactive({ menu: true, dialog: false });
  const dialogUpdates: boolean[] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp(defineComponent({ setup: () => () => [
    h(Menu, { open: state.menu, portalled: false, "onUpdate:open": (next: boolean | undefined) => { state.menu = next === true; } }, {
      trigger: () => h("button", { type: "button" }, "更多操作"),
      default: () => h(MenuItem, { value: "delete", closeOnSelect: false, onSelect: () => { state.dialog = true; } }, () => "删除")
    }),
    h(DialogRoot, {
      open: state.dialog, trapFocus: false, preventScroll: false, restoreFocus: false,
      "onUpdate:open": (next: boolean) => { dialogUpdates.push(next); state.dialog = next; }
    }, () => h(DialogContent, { title: "删除批注" }, () => h("p", "确认删除？")))
  ] }));
  app.mount(host);
  try {
    await vi.waitFor(() => expect(host.querySelector("[role=menuitem]")).not.toBeNull());
    state.dialog = true;
    await vi.waitFor(() => expect(document.querySelector(".qk-dialog__content")).not.toBeNull());
    await new Promise(resolve => setTimeout(resolve, 20));
    state.menu = false;
    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(dialogUpdates).toEqual([]);
    expect(state.dialog).toBe(true);
  } finally {
    app.unmount(); host.remove();
  }
});
