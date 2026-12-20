// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from "vue";
import { expect, it } from "vitest";
import Toolbar from "../toolbar.vue";

it("keeps configured toggles controlled and routes only enabled actions", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const pressed = ref(false);
  const selected: string[] = [];
  const toggles: Array<[string, boolean]> = [];
  const app = createApp({ render: () => h(Toolbar, {
    label: "Configured", variant: "outlined", items: [
      { value: "save", label: "Save" },
      { value: "format", label: "Format", kind: "group", children: [
        { value: "bold", label: "Bold", kind: "toggle", pressed: pressed.value },
        { value: "locked", label: "Locked", disabled: true }
      ] }
    ], onSelect: (value: string) => selected.push(value),
    onToggle: (value: string, state: boolean) => toggles.push([value, state])
  }) });
  try {
    app.mount(host);
    await nextTick();
    const buttons = host.querySelectorAll<HTMLButtonElement>("button");
    buttons[0]!.click();
    buttons[1]!.click();
    buttons[2]!.click();
    await nextTick();
    expect(selected).toEqual(["save"]);
    expect(toggles).toEqual([["bold", true]]);
    expect(buttons[1]!.getAttribute("aria-pressed")).toBe("false");
    pressed.value = true;
    await nextTick();
    expect(buttons[1]!.getAttribute("aria-pressed")).toBe("true");
    buttons[1]!.click();
    expect(toggles).toEqual([["bold", true], ["bold", false]]);
    expect(buttons[2]!.getAttribute("tabindex")).toBe("-1");
  } finally { app.unmount(); host.remove(); }
});

it("distinguishes split action and disclosure names and preserves explicit disclosure copy", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({ render: () => h(Toolbar, { label: "格式", items: [
    { value: "paste", label: "粘贴", kind: "split", items: [{ value: "plain", label: "只保留文本" }] },
    { value: "color", label: "颜色", kind: "split", disclosureLabel: "选择颜色", items: [{ value: "black", label: "黑色" }] }
  ] }) });
  try {
    app.mount(host);
    await nextTick();
    expect(host.querySelectorAll('button[aria-label="粘贴"]')).toHaveLength(1);
    expect(host.querySelector('button[aria-label="更多 · 粘贴"]')).not.toBeNull();
    expect(host.querySelector('button[aria-label="选择颜色"]')).not.toBeNull();
  } finally { app.unmount(); host.remove(); }
});
