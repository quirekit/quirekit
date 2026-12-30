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

describe("Classic shell refresh fan-out", () => {
  it("keeps the always-mounted header and footer still when only the context object is replaced", async () => {
    const { model, updates } = await mountShell();
    const context = model.context!;

    // The runtime publishes a fresh context for every accepted editor state.
    updates.clear();
    model.context = { ...context };
    await nextTick();
    for (const name of ["classic-editor-shell", "task-navigation", "tabs", "tab", "zoom", "select", "document-identity", "classic-editor-product-popmenu", "sidebar-reveal"]) {
      expect(updates.get(name) ?? 0, name).toBe(0);
    }
    // Workspace widgets still receive every new context.
    expect(updates.get("classic-editor-workspace-widgets") ?? 0).toBeGreaterThan(0);
  });

  it("still rerenders those surfaces when a value they present changes", async () => {
    const { model, updates } = await mountShell();
    const context = model.context!;

    updates.clear();
    context.ui.setZoom(150);
    model.context = { ...context };
    await nextTick();
    expect(updates.get("zoom") ?? 0).toBeGreaterThan(0);
    expect(updates.get("task-navigation") ?? 0).toBe(0);

    updates.clear();
    model.context = { ...context, locale: "en" };
    model.locale = "en";
    await nextTick();
    expect(updates.get("task-navigation") ?? 0).toBeGreaterThan(0);
    expect(updates.get("zoom") ?? 0).toBeGreaterThan(0);
  });
});

/**
 * Mounts the real shell over a mounted context and counts component rerenders by name.
 *
 * @returns Reactive shell model and the rerender counts since the last clear.
 */
async function mountShell(): Promise<{ model: ClassicEditorShellModel; updates: Map<string, number> }> {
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
  const updates = new Map<string, number>();
  const app = createClassicEditorUiApp(ClassicEditorShell, { model }, { theme: () => model.theme, locale: () => model.locale });
  app.mixin({
    /** Counts one finished rerender of the component this hook runs for. */
    updated() {
      const name = (this.$options as { __name?: string }).__name ?? this.$options.name ?? "";
      updates.set(name, (updates.get(name) ?? 0) + 1);
    }
  });
  cleanups.push(() => app.unmount());
  app.mount(host);
  await nextTick();
  await nextTick();
  return { model, updates };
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
