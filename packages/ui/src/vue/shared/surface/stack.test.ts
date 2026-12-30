// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick, reactive } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import Menu from "../../menu/menu.vue";
import MenuItem from "../../menu/menu-item.vue";
import Submenu from "../../menu/menu-submenu.vue";
import PopoverContent from "../../popover/content.vue";
import PopoverRoot from "../../popover/root.vue";
import PopoverTrigger from "../../popover/trigger.vue";
import Select from "../../select/select.vue";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

/** @param render - Fixture tree. */
function mount(render: () => unknown): void {
  const host = document.body.appendChild(document.createElement("div"));
  const app = createApp(defineComponent({ setup: () => render as () => ReturnType<typeof h> }));
  app.mount(host);
  cleanups.push(() => { app.unmount(); host.remove(); });
}

/** @param selector - Overlay content. @returns Depth published on its positioner. */
function depth(selector: string): string | undefined {
  return document.querySelector(selector)?.closest<HTMLElement>("[style*='--qk-surface-depth']")?.style.getPropertyValue("--qk-surface-depth");
}

it("places menus, submenus and selects above the popover that contains them, whichever portal mounts first", async () => {
  mount(() => h(PopoverRoot, { defaultOpen: true, autoFocus: false }, () => [
    h(PopoverTrigger, () => "引用"),
    h(PopoverContent, () => [
      h(Select, { label: "更新方式", items: [{ value: "auto", label: "自动更新" }], open: true }),
      h(Menu, { open: true }, {
        trigger: () => h("button", { type: "button" }, "更多"),
        default: () => h(Submenu, { open: true }, { trigger: () => "更新方式", default: () => h(MenuItem, { value: "auto" }, () => "自动") })
      })
    ])
  ]));
  await vi.waitFor(() => expect(document.querySelector("[data-qk-submenu-content]")).not.toBeNull());
  expect(depth(".qk-popover__content")).toBe("0");
  expect(depth("[data-qk-menu-content]")).toBe("1");
  expect(depth("[data-qk-submenu-content]")).toBe("2");
  await vi.waitFor(() => expect(depth(".qk-select__content")).toBe("1"));
});

it("closes a popover with the menu that contains it but keeps one the menu merely opened", async () => {
  const state = reactive({ menu: true, opened: false });
  const closed = vi.fn();
  mount(() => [
    h(Menu, { open: state.menu, "onUpdate:open": (next: boolean | undefined) => { state.menu = next === true; } }, {
      trigger: () => h("button", { type: "button" }, "插入"),
      default: () => h(MenuItem, { value: "reference", closeOnSelect: false }, () => "引用")
    }),
    h(PopoverRoot, { open: state.opened, autoFocus: false, "onUpdate:open": (next: boolean) => { closed(next); state.opened = next; } }, () =>
      h(PopoverContent, () => "选择来源"))
  ]);
  await vi.waitFor(() => expect(document.querySelector("[role=menuitem]")).not.toBeNull());
  await new Promise(resolve => setTimeout(resolve, 20));
  state.opened = true;
  await vi.waitFor(() => expect(document.querySelector(".qk-popover__content")).not.toBeNull());
  await new Promise(resolve => setTimeout(resolve, 20));
  state.menu = false;
  await nextTick();
  await new Promise(resolve => setTimeout(resolve, 20));
  expect(closed).not.toHaveBeenCalled();
  expect(state.opened).toBe(true);
});
