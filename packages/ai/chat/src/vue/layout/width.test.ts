// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { applyPanelWidth, measurePanel, widthSource } from "./width";

/**
 * @param width - Simulated width of the containing editor or viewport.
 * @returns A host retained across panel remounts.
 */
function frame(width: number): HTMLElement {
  const host = document.createElement("div");
  Object.defineProperty(host, "clientWidth", { value: width, configurable: true });
  return host;
}

it("keeps the preferred track across temporary bounds without sharing it between layouts or editors", () => {
  const host = frame(1400);
  const initial = measurePanel(host, "side", 319);
  expect(initial.now).toBe(319);
  expect(initial.preferred).toBeUndefined();
  applyPanelWidth(host, "side", 580, initial);
  expect(measurePanel(host, "wide", 680).preferred).toBeUndefined();
  expect(measurePanel(frame(1400), "side", 319).preferred).toBeUndefined();

  Object.defineProperty(host, "clientWidth", { value: 810 });
  const narrow = measurePanel(host, "side", 579);
  applyPanelWidth(host, "side", narrow.preferred, narrow);
  expect(host.style.getPropertyValue("--qk-ai-chat-resized-side")).toBe("450px");
  Object.defineProperty(host, "clientWidth", { value: 1400 });
  const restored = measurePanel(host, "side", 449);
  expect(restored.now).toBe(580);
  applyPanelWidth(host, "side", undefined, restored);
  expect(host.style.getPropertyValue("--qk-ai-chat-resized-side")).toBe("");
  expect(measurePanel(host, "side", 359).now).toBe(359);
});

it("measures the unchanged container for embedded and full-page layouts and mirrors the active edge", () => {
  const parent = frame(1120);
  const editor = frame(460);
  parent.append(editor);
  editor.dataset.qkChatResize = "parent";
  expect(widthSource(editor)).toBe(parent);
  expect(measurePanel(editor, "side", 330).direction).toBe(-1);
  expect(measurePanel(editor, "page", 500).direction).toBe(1);
  editor.dataset.qkChatResize = "viewport";
  expect(widthSource(editor)).toBe(document.documentElement);
  editor.style.direction = "rtl";
  document.body.append(parent);
  try {
    expect(measurePanel(editor, "side", 330).direction).toBe(1);
    expect(measurePanel(editor, "page", 500).direction).toBe(-1);
  } finally {
    parent.remove();
  }
});
