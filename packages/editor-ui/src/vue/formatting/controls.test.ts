// @vitest-environment happy-dom
import { createApp, h, nextTick, type App, type VNode } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import { EditorLinkForm, EditorListPresetGallery, EditorUIColorMenu, EditorUIPaperPanel } from "./index";

const apps: App[] = [];
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount();
  document.body.replaceChildren();
});

/**
 * Mounts public controls in independent roots to exercise keyboard and label ownership.
 * @param render - Product-specific bindings for the control.
 * @returns Mounted root.
 */
async function mount(render: () => VNode) {
  const root = document.createElement("div");
  document.body.append(root);
  const app = createApp({ render });
  apps.push(app);
  app.mount(root);
  await nextTick();
  return root;
}

it("keeps a complex link label read-only while the address remains editable", async () => {
  const update = vi.fn();
  const modelValue = { text: "Label", href: "", mode: "external", bookmark: null } as const;
  const root = await mount(() => h(EditorLinkForm, {
    modelValue, locale: "en", bookmarks: [], headings: [], showText: true, addressInvalid: false,
    idPrefix: "owner", textReadOnly: true, textMaxLength: 40, "onUpdate:modelValue": update
  }));
  const label = root.querySelector<HTMLInputElement>("#owner-display-text")!;
  const address = root.querySelector<HTMLInputElement>("#owner-address")!;
  expect(label.readOnly).toBe(true);
  expect(label.maxLength).toBe(40);
  expect(address.readOnly).toBe(false);
  address.value = "https://example.com";
  address.dispatchEvent(new Event("input", { bubbles: true }));
  expect(update).toHaveBeenCalledWith({ ...modelValue, href: address.value });
});

it("respects the host's paper scope and keeps preset selection independent of custom sizes", async () => {
  const select = vi.fn();
  const apply = vi.fn();
  const root = await mount(() => h(EditorUIPaperPanel, {
    label: "Paper", heading: "Custom", items: [
      { label: "A4", value: "a4", description: "21 × 29.7", width: 210, height: 297 },
      { label: "Envelope", value: "envelope", description: "22 × 11", width: 220, height: 110 }
    ],
    active: null, formClass: "form", draft: { width: 21, height: NaN },
    disabled: true, canApply: false, widthLabel: "Width", heightLabel: "Height", applyLabel: "Apply",
    onSelect: select, onApply: apply
  }));
  const fields = [...root.querySelectorAll<HTMLInputElement>('input[role="spinbutton"]')];
  expect(fields.map(input => [input.value, input.disabled])).toEqual([["21", true], ["", true]]);
  const sheets = [...root.querySelectorAll<HTMLElement>(".qk-layout-paper-preview")];
  expect(sheets.map(sheet => [sheet.style.width, sheet.style.height])).toEqual([["40px", "56px"], ["56px", "28px"]]);
  root.querySelector<HTMLButtonElement>("footer button")!.click();
  expect(apply).not.toHaveBeenCalled();
  root.querySelector<HTMLElement>('[role="option"]')!.click();
  expect(select).toHaveBeenCalledWith("a4");
});

it("routes only enabled list actions and leaves custom controls in the slot", async () => {
  const action = vi.fn();
  const root = await mount(() => h(EditorListPresetGallery, {
    label: "Lists", items: [], scopes: [{ value: "single", label: "Single" }],
    actions: [{ key: "none", label: "Clear", disabled: true }, { key: "continue", label: "Continue" }],
    onAction: action
  }, { default: () => h("span", { id: "restart" }, "Start at") }));
  root.querySelector<HTMLButtonElement>('[aria-label="Clear"]')!.click();
  root.querySelector<HTMLButtonElement>('[aria-label="Continue"]')!.click();
  expect(action.mock.calls).toEqual([["continue"]]);
  expect(root.querySelector("#restart")).not.toBeNull();
});

it("keeps menu keys local, lets Escape bubble and separates preview from commit", async () => {
  const commit = vi.fn();
  const root = await mount(() => h(EditorUIColorMenu, {
    color: "#123456", resetActive: false, resetLabel: "Reset", applyLabel: "Apply",
    showMore: true, colors: [["#abcd00"]], onCommit: commit
  }));
  const keys: string[] = [];
  root.addEventListener("keydown", event => keys.push(event.key));
  const swatch = root.querySelector<HTMLButtonElement>(".qk-color-picker__swatch-trigger")!;
  expect(document.activeElement).toBe(swatch);
  for (const key of ["ArrowRight", "Escape"]) swatch.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  expect(keys).toEqual(["Escape"]);
  root.querySelector<HTMLButtonElement>(".qk-color-picker__more")!.click();
  await nextTick();
  root.querySelector<HTMLButtonElement>(".qk-color-picker__back")!.click();
  await nextTick();
  expect(commit).not.toHaveBeenCalled();
  root.querySelector<HTMLButtonElement>(".qk-color-picker__swatch-trigger")!.click();
  root.querySelector<HTMLButtonElement>(".qk-color-picker__reset")!.click();
  expect(commit.mock.calls).toEqual([["#ABCD00"], [null]]);
});
