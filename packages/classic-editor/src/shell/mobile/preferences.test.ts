import { expect, it } from "vitest";
import { ClassicEditorUiControllerRuntime } from "../../runtime/ui/controller";
import { reconcileClassicMobilePreferences } from "./preferences";

it("restores desktop intent after compact UI changes and replacement subscribers", () => {
  const ui = new ClassicEditorUiControllerRuntime(true, true);
  ui.setZoom(83);
  ui.setZoomMode("fit-page");
  let compact = true;
  const unsubscribe = ui.subscribe(() => reconcileClassicMobilePreferences(ui, compact));
  reconcileClassicMobilePreferences(ui, compact);
  expect(ui.state.zoomMode).toBe("fit-content");
  expect(ui.state.leftSidebar.visible).toBe(false);
  ui.setZoom(120);
  ui.setSidebarVisible("left", true);
  unsubscribe();
  // A new Shell consults the same UI owner; it must not capture mobile values.
  const dispose = ui.subscribe(() => reconcileClassicMobilePreferences(ui, compact));
  reconcileClassicMobilePreferences(ui, compact);
  expect(ui.state.zoom).toBe(120);
  expect(ui.state.leftSidebar.visible).toBe(true);
  compact = false;
  reconcileClassicMobilePreferences(ui, compact);
  expect(ui.state.zoom).toBe(83);
  expect(ui.state.zoomMode).toBe("fit-page");
  expect(ui.state.leftSidebar.visible).toBe(true);
  expect(ui.state.rightSidebar.visible).toBe(true);
  dispose();
});

it("keeps each instance's desktop preference and subsequent entry independent", () => {
  const first = new ClassicEditorUiControllerRuntime(false, false);
  const second = new ClassicEditorUiControllerRuntime(true, false);
  second.setZoom(150);
  reconcileClassicMobilePreferences(first, true);
  reconcileClassicMobilePreferences(second, true);
  reconcileClassicMobilePreferences(first, false);
  expect(first.state.zoom).toBe(100);
  expect(second.state.zoomMode).toBe("fit-content");
  first.setZoom(70);
  reconcileClassicMobilePreferences(first, true);
  reconcileClassicMobilePreferences(first, false);
  reconcileClassicMobilePreferences(second, false);
  expect(first.state.zoom).toBe(70);
  expect(second.state.zoom).toBe(150);
  expect(second.state.leftSidebar.visible).toBe(true);
});

it("respects the open and closed states of a responsive right panel across rotations", () => {
  const ui = new ClassicEditorUiControllerRuntime(false, false);
  const panel = { kind: "sidebar-panel", side: "right", label: "Chat", id: "chat", preserveOnResize: true, render: () => null } as const;
  reconcileClassicMobilePreferences(ui, true, [panel]);
  ui.openSidebarPanel("right", panel.id);
  reconcileClassicMobilePreferences(ui, false, [panel]);
  expect(ui.state.rightSidebar.visible).toBe(true);
  reconcileClassicMobilePreferences(ui, true, [panel]);
  expect(ui.state.rightSidebar.visible).toBe(true);
  ui.closeSidebar("right");
  reconcileClassicMobilePreferences(ui, false, [panel]);
  expect(ui.state.rightSidebar.visible).toBe(false);
});

it("shows one of the right and document panels in compact chrome and restores both on desktop", () => {
  const ui = new ClassicEditorUiControllerRuntime(false, false);
  ui.openSidebarPanel("document", "review");
  ui.openSidebarPanel("right", "assistant");
  const dispose = ui.subscribe(() => reconcileClassicMobilePreferences(ui, true));
  reconcileClassicMobilePreferences(ui, true);
  expect([ui.state.rightSidebar.visible, ui.state.documentSidebar.visible]).toEqual([false, false]);
  ui.openSidebarPanel("document", "review");
  ui.openSidebarPanel("right", "assistant");
  expect([ui.state.rightSidebar.visible, ui.state.documentSidebar.visible]).toEqual([true, false]);
  ui.openSidebarPanel("document", "review");
  expect([ui.state.rightSidebar.visible, ui.state.documentSidebar.visible]).toEqual([false, true]);
  dispose();
  reconcileClassicMobilePreferences(ui, false);
  expect([ui.state.rightSidebar.visible, ui.state.documentSidebar.visible]).toEqual([true, true]);
});
