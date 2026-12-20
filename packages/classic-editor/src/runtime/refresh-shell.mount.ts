// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from "vitest";
import { createClassicEditor } from ".";

vi.mock("./document-fonts", () => ({
  createClassicEditorDocumentFontReadiness: () => ({
    update: () => undefined, destroy: () => undefined,
    resolveFamily: (family: string) => Promise.resolve({ requestedFamily: family, renderedFamily: null, status: "fallback", source: "fallback" })
  }),
  gateClassicEditorFirstPaint: () => () => undefined,
  startClassicDocumentFontPreload: () => undefined,
  classicMountFontPreloadTimeoutMs: 2500
}));

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  localStorage.clear();
  document.body.replaceChildren();
});

it("mounts a side panel once when the saved dark appearance applies while the panel mounts", () => {
  localStorage.setItem("quirekit.classic.theme-preference", "dark");
  const root = document.createElement("div");
  document.body.append(root);
  const instance = createClassicEditor({ surfaceMode: "user" });
  cleanups.push(() => instance.destroy());
  instance.mount(root);

  expect(root.querySelector<HTMLElement>(".qk-classic-editor")!.style.colorScheme).toBe("dark");
  expect(root.querySelectorAll("aside.qk-classic-editor__sidebar--left > section")).toHaveLength(1);
});
