import { QuireEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { FontSize, TextStyle } from "@quirekit/extension-text-style";
import { shallowReactive } from "vue";
import { afterEach, expect, it, vi } from "vitest";
import type { ClassicEditorToolbarContributionState } from "@classic/types";
import { createClassicFontSizeToolbar } from "./factory";

const cleanup: Array<() => void> = [];
afterEach(() => { cleanup.splice(0).forEach(dispose => dispose()); });

it("offers the presets as a current-value menu on the touch edit bar and applies a chosen preset", () => {
  const editor = new QuireEditor({ extensions: [StarterKit, TextStyle, FontSize], content: "<p>alpha</p>" });
  cleanup.push(() => editor.destroy());
  const refreshProductUi = vi.fn();
  const state = shallowReactive({
    context: { editor, locale: "zh-CN", instance: { refreshProductUi } } as unknown as ClassicEditorToolbarContributionState["context"],
    touch: false
  });
  const toolbar = createClassicFontSizeToolbar(state);
  const items = () => (toolbar.items as { value: readonly { value: string; kind?: string; text?: string; items?: readonly { children?: readonly { value: string }[]; selectedValue?: string }[] }[] }).value;
  expect(items().map(item => item.value)).toEqual(["size", "increase", "decrease"]);

  state.touch = true;
  const [entry] = items();
  expect(entry).toMatchObject({ value: "size", kind: "menu" });
  const presets = entry!.items![0]!;
  expect(presets.children!.length).toBeGreaterThan(5);

  editor.commands.setTextSelection({ from: 1, to: 6 });
  const choice = presets.children!.find(child => child.value !== presets.selectedValue)!;
  toolbar.execute?.({ item: entry!, value: choice.value, path: ["size", choice.value], source: "menu", payload: undefined } as never);
  expect(refreshProductUi).toHaveBeenCalledOnce();
  // The runtime publishes a fresh context after every accepted state.
  state.context = { ...state.context };
  expect(items()[0]!.items![0]!.selectedValue).toBe(choice.value);
});
