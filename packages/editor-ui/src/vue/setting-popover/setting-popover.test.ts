// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from "vue";
import { expect, it, vi } from "vitest";
import type { PaintFill, PaintFillOptions } from "../../paint-settings";
import PaintFillSettings from "../paint-settings/fill.vue";

const options: PaintFillOptions = { kinds: ["none", "solid", "gradient", "pattern"], theme: ["#2563EB", "#DC2626"], rotates: true };

it("shows the current value on one line and changes it in a popover that stays open", async () => {
  const state = reactive<{ value: PaintFill | undefined }>({ value: undefined }), host = document.createElement("div");
  const change = vi.fn((value: PaintFill) => { state.value = value; });
  document.body.append(host);
  const app = createApp({ render: () => h(PaintFillSettings, { locale: "zh-CN", value: state.value, options, onChange: change }) });
  app.mount(host);
  const trigger = host.querySelector("button")!, content = () => document.querySelector<HTMLElement>(".qk-editor-setting-popover:not([hidden])");
  expect(host.textContent).toBe("填充混合");
  expect(host.querySelector(".qk-color-picker__trigger-none")).toBeNull();
  expect(content()?.dataset.state).not.toBe("open");
  trigger.click();
  await vi.waitFor(() => expect(content()?.dataset.state).toBe("open"));
  expect(content()!.querySelector("input:checked")).toBeNull();
  /** @param label - Segment to choose. */
  const choose = async (label: string): Promise<void> => {
    [...content()!.querySelectorAll("label")].find(item => item.textContent === label)!.click();
    await nextTick();
  };
  await choose("渐变");
  await vi.waitFor(() => expect(host.textContent).toBe("填充渐变"));
  expect(content()!.querySelectorAll(".qk-paint__swatch")).toHaveLength(options.theme.length);
  expect(content()!.textContent).toContain("角度（°）");
  expect(content()!.textContent).toContain("随形状旋转");
  await choose("无");
  await vi.waitFor(() => expect(host.querySelector(".qk-color-picker__trigger-none")).not.toBeNull());
  expect(content()!.dataset.state).toBe("open");
  expect(change).toHaveBeenCalledTimes(2);
  app.unmount();
  host.remove();
});
