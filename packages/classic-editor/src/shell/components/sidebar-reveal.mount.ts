import { defaultTheme } from "@quirekit/ui";
// @vitest-environment happy-dom

import { nextTick, shallowReactive } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import { createEditor } from "@quirekit/core";
import { ClassicEditorKit } from "../../extensions";
import { createClassicEditor } from "../../runtime";
import type { ClassicEditorRenderContext } from "../../types";
import type { ClassicEditorShellModel } from "../types";
import { createClassicEditorUiApp } from "../vue-app";
import ClassicEditorShell from "./classic-editor-shell.vue";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

describe("Classic left sidebar reveal", () => {
  it("offers the collapsed left panel at the workspace corner and opens it again", async () => {
    const { host, model, publish } = await mountShell();
    const ui = model.context!.ui;
    /** @returns The reveal button, present only while the left sidebar is collapsed. */
    const button = () => host.querySelector<HTMLButtonElement>("[data-qk-classic-sidebar-reveal] button");

    ui.openSidebarPanel("left", "outline");
    await publish();
    expect(button()).toBeNull();

    ui.closeSidebar("left");
    await publish();
    expect(button()?.getAttribute("aria-label")).toBe("展开大纲");
    expect(host.querySelector("[data-qk-classic-sidebar-reveal]")?.parentElement)
      .toBe(host.querySelector(".qk-classic-editor__workspace-header"));

    button()!.click();
    await publish();
    expect(ui.state.leftSidebar).toMatchObject({ visible: true, activePanelId: "outline" });
    expect(button()).toBeNull();
  });

  it("stays out of the compact layout and follows the interface language", async () => {
    const { host, model, publish } = await mountShell();
    model.context!.ui.closeSidebar("left");
    model.context = { ...model.context!, locale: "en" };
    model.locale = "en";
    await nextTick();
    expect(host.querySelector("[data-qk-classic-sidebar-reveal] button")?.getAttribute("aria-label")).toBe("Show Outline");

    model.compact = true;
    await publish();
    expect(host.querySelector("[data-qk-classic-sidebar-reveal] button")).toBeNull();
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
