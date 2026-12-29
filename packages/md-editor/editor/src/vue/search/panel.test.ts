// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, shallowRef } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createComponentHost, type SearchAction, type SearchPanelProps } from "@quirekit/msfe-core";
import { VueComponentViewRenderer, VueNodeViewHost } from "@quirekit/msfe-vue";
import { createMdEditor } from "../../editor";
import { mdLocaleKey } from "../context";
import SearchPanel from "./panel.vue";
import { MD_SEARCH_MODE_EVENT, mdSearchKeymap } from "../../search/mode";

/** Panel state the test drives like the editor bridge does. */
type MutablePanelProps = { -readonly [Key in keyof SearchPanelProps]: SearchPanelProps[Key] };

const dispose: (() => void)[] = [];
afterEach(() => { for (const cleanup of dispose.splice(0)) cleanup(); });

/**
 * @param overrides - Initial panel state.
 * @returns Mounted panel with mutable props and the actions it ran.
 */
async function mountPanel(overrides: Partial<SearchPanelProps> = {}) {
  const actions: SearchAction[] = [];
  const view: MutablePanelProps = reactive<MutablePanelProps>({
    query: { search: "", replace: "", caseSensitive: false, regexp: false, wholeWord: false },
    matches: { total: 0, current: 0, limited: false }, valid: true, readOnly: false, composing: false,
    setQuery: vi.fn(() => true), run: (action: SearchAction) => { actions.push(action); return true; }, phrase: key => key,
    ...overrides,
  });
  const editor = document.createElement("div"); editor.className = "cm-editor";
  const host = document.createElement("div"); host.className = "msfe-search-panel"; editor.append(host); document.body.append(editor);
  const app = createApp({ render: () => h(SearchPanel, { view }) });
  app.provide(mdLocaleKey, shallowRef("zh-CN"));
  app.mount(host);
  dispose.push(() => { app.unmount(); editor.remove(); });
  await nextTick();
  const status = () => host.querySelector(".md-search__status")!.textContent;
  return { host, view, actions, status };
}

describe("MD Editor search panel", () => {
  it("reports idle, counted, current, empty and invalid states", async () => {
    const panel = await mountPanel();
    expect(panel.status()).toBe("输入内容开始查找");
    panel.view.query = { ...panel.view.query, search: "md" };
    panel.view.matches = { total: 12, current: 0, limited: false }; await nextTick();
    expect(panel.status()).toBe("找到 12 个匹配项");
    panel.view.matches = { total: 1000, current: 3, limited: true }; await nextTick();
    expect(panel.status()).toBe("第 3 / 1000+ 项");
    panel.view.matches = { total: 0, current: 0, limited: false }; await nextTick();
    expect(panel.status()).toBe("未找到匹配项");
    panel.view.valid = false; await nextTick();
    expect(panel.status()).toBe("正则表达式无效");
  });

  it("lets MSFE run Enter and Shift+Enter once per key in the mounted search panel", async () => {
    const host = createComponentHost("vue");
    const parent = document.body.appendChild(document.createElement("div"));
    const app = createApp({ render: () => h(VueNodeViewHost, { host }) });
    app.mount(document.createElement("div"));
    const editor = createMdEditor({ parent, componentHost: host, markdown: "md one md two md",
      extensions: [{ id: "md-search", extensions: mdSearchKeymap }],
      searchPanel: VueComponentViewRenderer<SearchPanelProps>(SearchPanel) });
    dispose.push(() => { editor.destroy(); app.unmount(); host.destroy(); parent.remove(); });
    editor.focus();
    const key = (value: string, modifiers: KeyboardEventInit = {}) => new KeyboardEvent("keydown",
      { key: value, bubbles: true, cancelable: true, ...modifiers });
    document.activeElement!.dispatchEvent(key("f", { ctrlKey: true }));
    await nextTick();
    const input = parent.querySelector<HTMLInputElement>("input[main-field=true]")!;
    input.value = "md";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    input.dispatchEvent(key("Enter"));
    expect(editor.state.selection.main.from).toBe(0);
    input.dispatchEvent(key("Enter"));
    expect(editor.state.selection.main.from).toBe(7);
    input.dispatchEvent(key("Enter", { shiftKey: true }));
    expect(editor.state.selection.main.from).toBe(0);
  });

  it("reports a replace-all result until matches reappear", async () => {
    const panel = await mountPanel({ query: { search: "md", replace: "MD", caseSensitive: false, regexp: false, wholeWord: false }, matches: { total: 5, current: 1, limited: false } });
    panel.host.dispatchEvent(new CustomEvent(MD_SEARCH_MODE_EVENT, { detail: "replace" })); await nextTick();
    const replaceAll = [...panel.host.querySelectorAll("button")].find(button => button.textContent?.trim() === "全部替换")!;
    replaceAll.click(); panel.view.matches = { total: 0, current: 0, limited: false }; await nextTick();
    expect(panel.actions).toContain("replaceAll");
    expect(panel.status()).toBe("已替换 5 处");
    panel.view.matches = { total: 5, current: 0, limited: false }; await nextTick();
    expect(panel.status()).toBe("找到 5 个匹配项");
  });

  it("offers no replacement while read-only", async () => {
    const panel = await mountPanel({ readOnly: true });
    panel.host.dispatchEvent(new CustomEvent(MD_SEARCH_MODE_EVENT, { detail: "replace" })); await nextTick();
    expect(panel.host.querySelector("input[name=replace]")).toBeNull();
    expect(panel.host.querySelector(".qk-segmented")).toBeNull();
  });
});
