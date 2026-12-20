// @vitest-environment happy-dom
import { createApp, h, shallowRef } from "vue";
import { expect, it } from "vitest";
import DialogRoot from "./root.vue";
import DialogContent from "./content.vue";

/** 等待浮层完成延后的挂载与还原。 */
async function settle(): Promise<void> {
  await new Promise(resolve => { setTimeout(resolve, 80); });
}

it("连续切换对话框后恢复页面的指针操作", async () => {
  const name = shallowRef<string | undefined>("a");
  const host = document.body.appendChild(document.createElement("div"));
  const app = createApp({ render: () => {
    const title = name.value;
    return title === undefined ? null : h(DialogRoot, { key: title, open: true }, () => h(DialogContent, { title }, () => "内容"));
  } });
  app.mount(host);
  for (const next of ["b", "c", "d", undefined]) {
    await settle();
    name.value = next;
  }
  await settle();
  const { pointerEvents } = document.body.style;
  app.unmount();
  host.remove();
  expect(pointerEvents).toBe("");
});

it("上层对话框关闭后，下层对话框继续锁定页面", async () => {
  const upper = shallowRef(true);
  const host = document.body.appendChild(document.createElement("div"));
  const app = createApp({ render: () => [true, upper.value].map((open, index) =>
    h(DialogRoot, { key: index, open }, () => h(DialogContent, { title: String(index) }, () => "内容"))) });
  app.mount(host);
  await settle();
  upper.value = false;
  await settle();
  const { pointerEvents } = document.body.style;
  app.unmount();
  host.remove();
  expect(pointerEvents).toBe("none");
});
