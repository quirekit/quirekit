// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { expect, it, vi } from "vitest";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MdEditorPanel, MdEditorPanelContext, MdEditorPanelLayout } from "../../panels/types";
import PanelHost from "./host.vue";

it("passes a panel's layout request to the editor and reports the layout it takes", async () => {
  let context!: MdEditorPanelContext;
  const update = vi.fn();
  const panel: MdEditorPanel = { id: "ai", label: { "zh-CN": "AI", en: "AI" }, icon: "messageCircle", layouts: ["side", "page"],
    mount: value => { context = value; return { element: document.createElement("div"), update, destroy: vi.fn() }; } };
  const open = ref(true);
  const editor = { documentScope: { disposed: false } } as MsfeEditor;
  const layout = ref<MdEditorPanelLayout>("side");
  const requested = vi.fn((next: MdEditorPanelLayout) => { layout.value = next; });
  const root = document.createElement("div"); document.body.append(root);
  const app = createApp({ render: () => h(PanelHost, { panel, editor, locale: "zh-CN", open: open.value, layout: layout.value, onLayout: requested }) });
  app.mount(root);
  try {
    await vi.waitFor(() => expect(context).toBeDefined());
    expect(context.layout).toBe("side");
    context.setLayout("page");
    expect(requested).toHaveBeenCalledWith("page");
    await nextTick();
    expect(update).toHaveBeenLastCalledWith({ locale: "zh-CN", layout: "page" });
    open.value = false;
    await nextTick();
    context.setLayout("side");
    expect(requested).toHaveBeenCalledTimes(1);
    open.value = true;
    await nextTick();
    context.setLayout("side");
    expect(requested).toHaveBeenCalledTimes(2);
  } finally { app.unmount(); root.remove(); }
  context.setLayout("page");
  expect(requested).toHaveBeenCalledTimes(2);
});
