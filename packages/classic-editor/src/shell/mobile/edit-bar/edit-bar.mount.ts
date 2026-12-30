import { defaultTheme } from "@quirekit/ui";
// @vitest-environment happy-dom

import { nextTick, shallowReactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditor } from "@quirekit/core";
import { ClassicEditorKit } from "../../../extensions";
import { createClassicEditor } from "../../../runtime";
import type { ClassicEditorRenderContext } from "../../../types";
import type { ClassicEditorShellModel } from "../../types";
import { createClassicEditorUiApp } from "../../vue-app";
import ClassicEditorShell from "../../components/classic-editor-shell.vue";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

describe("Classic compact edit bar", () => {
  it("replaces the ribbon with the edit bar and opens a task panel from More", async () => {
    const { host, model } = await mountShell();
    expect(host.querySelector(".qk-edit-bar")).toBeNull();

    model.compact = true;
    await nextTick();
    await nextTick();
    const bar = host.querySelector<HTMLElement>(".qk-classic-editor__mobile-edit-bar .qk-edit-bar")!;
    expect(bar).not.toBeNull();
    expect(host.querySelector<HTMLElement>(".qk-classic-editor__ribbon")!.style.display).toBe("none");
    // The built-in preset contributes only the View task, which goes behind More.
    const names = [...bar.querySelectorAll(".qk-edit-bar__bar [data-qk-toolbar-item]")].map(item => item.getAttribute("aria-label"));
    expect(names).toEqual(["键盘", "大纲", "更多"]);

    bar.querySelector<HTMLButtonElement>('.qk-edit-bar__bar [aria-label="更多"]')!.click();
    await vi.waitFor(() => expect(document.querySelector('.qk-drawer__content[role="dialog"] [aria-label="视图"]')).not.toBeNull());
    document.querySelector<HTMLButtonElement>('.qk-drawer__content[role="dialog"] [aria-label="视图"]')!.click();
    await vi.waitFor(() => expect(bar.querySelectorAll("[data-qk-edit-bar-panel] [data-qk-toolbar-item]").length).toBeGreaterThan(0));
    expect(bar.querySelector('[data-qk-edit-bar-panel] [role="toolbar"].qk-toolbar--mobile')).not.toBeNull();

    model.compact = false;
    await nextTick();
    expect(host.querySelector(".qk-edit-bar")).toBeNull();
  });
});

/**
 * Mounts the real shell over a mounted context.
 *
 * @returns Mount host, reactive shell model, and a publisher of a fresh context for the current UI state.
 */
async function mountShell(): Promise<{ host: HTMLElement; model: ClassicEditorShellModel; publish: () => Promise<void> }> {
  const host = document.createElement("div");
  document.body.append(host);
  const model = shallowReactive<ClassicEditorShellModel>({
    locale: "zh-CN",
    backend: "canvas",
    theme: defaultTheme,
    options: {
      embedded: false,
      menuBar: true,
      ribbon: true,
      toolbar: true,
      ruler: false,
      leftSidebar: false,
      rightSidebar: false,
      statusBar: true,
      activeRibbonTab: "home",
      commandBar: {}
    },
    context: createContext()
  });
  const app = createClassicEditorUiApp(ClassicEditorShell, { model }, { theme: () => model.theme, locale: () => model.locale });
  cleanups.push(() => app.unmount());
  app.mount(host);
  await nextTick();
  return {
    host,
    model,
    /** Publishes a fresh context, as the runtime does after every UI state change. */
    async publish() {
      model.context = { ...model.context! };
      await nextTick();
    }
  };
}

/**
 * Creates the mounted render-context shape the runtime publishes to the shell.
 *
 * @returns Complete render context over a real instance and editor.
 */
function createContext(): ClassicEditorRenderContext {
  const instance = createClassicEditor({ surfaceMode: "user" });
  const editor = createEditor({ extensions: [ClassicEditorKit] });
  cleanups.push(() => {
    editor.destroy();
    instance.destroy();
  });
  return {
    instance,
    editor,
    root: document.createElement("section"),
    ownerDocument: document,
    theme: defaultTheme,
    features: instance.features,
    locale: instance.locale,
    backend: instance.backend,
    ui: instance.ui
  };
}
