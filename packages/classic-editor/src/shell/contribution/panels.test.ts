// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";
import type {
  ClassicEditorRenderContext,
  ClassicEditorSidebarPanelContribution
} from "../../types";
import type { ClassicEditorShellRegions } from "../types";
import { destroyRenderedSidebars, renderSidebars } from "./panels";

describe("Classic sidebar panel lifecycle", () => {
  it("retains and updates one mounted panel across same-id refreshes", () => {
    const elements = createShellRegions();
    const update = vi.fn();
    const destroy = vi.fn();
    const render = vi.fn((context: ClassicEditorRenderContext) => {
      const button = context.ownerDocument.createElement("button");
      button.textContent = "Close";
      return { element: button, update, destroy };
    });
    const panel = {
      kind: "sidebar-panel",
      id: "inspector",
      side: "right",
      label: "Inspector",
      render
    } satisfies ClassicEditorSidebarPanelContribution;
    const firstContext = createContext("inspector", "canvas");
    const secondContext = createContext("inspector", "svg");

    renderSidebars(elements, [panel], firstContext);
    const firstButton = elements.rightSidebar.querySelector("button");
    renderSidebars(elements, [panel], secondContext);

    expect(render).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith(secondContext);
    expect(destroy).not.toHaveBeenCalled();
    expect(elements.rightSidebar.querySelector("button")).toBe(firstButton);

    destroyRenderedSidebars(elements);
    destroyRenderedSidebars(elements);
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("destroys a mounted panel when the selected contribution changes", () => {
    const elements = createShellRegions();
    const firstDestroy = vi.fn();
    const secondDestroy = vi.fn();
    const first = createMountedPanel("first", firstDestroy);
    const second = createMountedPanel("second", secondDestroy);

    renderSidebars(elements, [first, second], createContext("first", "canvas"));
    renderSidebars(elements, [first, second], createContext("second", "canvas"));

    expect(firstDestroy).toHaveBeenCalledOnce();
    expect(secondDestroy).not.toHaveBeenCalled();
    expect(elements.rightSidebar.textContent).toContain("second");

    renderSidebars(elements, [], createContext("second", "canvas"));
    expect(secondDestroy).toHaveBeenCalledOnce();
    expect(elements.rightSidebar.childNodes).toHaveLength(0);
  });

  it("refreshes stateless panel values instead of retaining stale nodes", () => {
    const elements = createShellRegions();
    let revision = 0;
    const panel = {
      kind: "sidebar-panel",
      id: "status",
      side: "right",
      label: "Status",
      render(context: ClassicEditorRenderContext) {
        const output = context.ownerDocument.createElement("output");
        output.textContent = String(++revision);
        return output;
      }
    } satisfies ClassicEditorSidebarPanelContribution;

    renderSidebars(elements, [panel], createContext("status", "canvas"));
    const firstOutput = elements.rightSidebar.querySelector("output");
    renderSidebars(elements, [panel], createContext("status", "canvas"));

    expect(elements.rightSidebar.textContent).toContain("2");
    expect(elements.rightSidebar.querySelector("output")).not.toBe(firstOutput);
  });

  it("lets a bare product workspace own its heading and panel spacing", () => {
    const elements = createShellRegions();
    const panel = {
      kind: "sidebar-panel",
      id: "workspace",
      side: "right",
      label: "AI workspace",
      presentation: "bare",
      render(context: ClassicEditorRenderContext) {
        const body = context.ownerDocument.createElement("div");
        body.dataset.workspace = "true";
        return body;
      }
    } satisfies ClassicEditorSidebarPanelContribution;

    renderSidebars(elements, [panel], createContext("workspace", "canvas"));

    const section = elements.rightSidebar.querySelector("section");
    const heading = elements.rightSidebar.querySelector("h2");
    expect(section?.dataset.presentation).toBe("bare");
    expect(heading?.hidden).toBe(true);
    expect(elements.rightSidebar.querySelector("[data-workspace=true]")).not.toBeNull();
  });

  it("provides one common close action for standard right-side panels", () => {
    const elements = createShellRegions();
    const closeSidebar = vi.fn();
    const panel = createMountedPanel("settings", vi.fn());

    renderSidebars(
      elements,
      [panel],
      createContext("settings", "canvas", closeSidebar)
    );
    elements.rightSidebar.querySelector<HTMLButtonElement>(
      "button[aria-label=Close]"
    )?.click();

    expect(closeSidebar).toHaveBeenCalledExactlyOnceWith("right");
  });

  it("keeps the shell's divider in the sidebar, after whichever panel it shows", () => {
    const elements = createShellRegions();
    const divider = elements.root.ownerDocument.createElement("div");
    divider.className = "qk-classic-editor__sidebar-resize";
    elements.leftSidebar.append(divider);
    const outline = { ...createMountedPanel("outline", vi.fn()), side: "left", label: "Outline" } as const;
    const pages = { ...createMountedPanel("pages", vi.fn()), side: "left", label: "Pages" } as const;
    const context = createContext(null, "canvas");
    Object.assign(context.ui.state.leftSidebar, { activePanelId: "outline" });

    renderSidebars(elements, [outline, pages], context);
    expect([...elements.leftSidebar.children].map(child => child.className)).toEqual(["qk-classic-editor__sidebar-panel", divider.className]);
    Object.assign(context.ui.state.leftSidebar, { activePanelId: "pages" });
    renderSidebars(elements, [outline, pages], context);
    expect(elements.leftSidebar.children).toHaveLength(2);
    expect(elements.leftSidebar.lastElementChild).toBe(divider);
    expect(elements.leftSidebar.textContent).toContain("pages");
    destroyRenderedSidebars(elements);
    expect([...elements.leftSidebar.children]).toEqual([divider]);
  });

  it("collapses a left panel with the icon its reveal button answers", () => {
    const elements = createShellRegions();
    const closeSidebar = vi.fn();
    const context = createContext(null, "canvas", closeSidebar);
    Object.assign(context.ui.state.leftSidebar, { activePanelId: "outline" });
    const panel = { ...createMountedPanel("outline", vi.fn()), side: "left", label: "Outline" } as const;

    renderSidebars(elements, [panel], context);
    const button = elements.leftSidebar.querySelector<HTMLButtonElement>("button[aria-label='Hide Outline']");
    expect(button?.innerHTML).toContain("lucide-panel-left-close");
    button?.click();

    expect(closeSidebar).toHaveBeenCalledExactlyOnceWith("left");
    expect(elements.leftSidebar.querySelector("button[aria-label=Close]")).toBeNull();
  });

  it("renders a document panel beside the paper, independently of the right panel", () => {
    const elements = createShellRegions();
    const destroyReview = vi.fn();
    const destroyAssistant = vi.fn();
    const review = { ...createMountedPanel("review", destroyReview), side: "document" } satisfies ClassicEditorSidebarPanelContribution;
    const assistant = createMountedPanel("assistant", destroyAssistant);

    renderSidebars(elements, [review, assistant], createContext("assistant", "canvas", vi.fn(), "review"));
    const reviewSection = elements.documentSidebar.firstElementChild;
    const assistantSection = elements.rightSidebar.firstElementChild;
    expect(elements.documentSidebar.hidden).toBe(false);
    expect(elements.rightSidebar.hidden).toBe(false);
    expect(reviewSection?.textContent).toContain("review");
    expect(assistantSection?.textContent).toContain("assistant");

    // Closing and reopening the assistant keeps the same mounted review panel.
    renderSidebars(elements, [review, assistant], createContext("assistant", "canvas", vi.fn(), "review", false));
    expect(elements.rightSidebar.hidden).toBe(true);
    expect(elements.documentSidebar.hidden).toBe(false);
    renderSidebars(elements, [review, assistant], createContext("assistant", "canvas", vi.fn(), "review"));
    expect(elements.documentSidebar.firstElementChild).toBe(reviewSection);
    expect(elements.rightSidebar.firstElementChild).toBe(assistantSection);
    expect(destroyReview).not.toHaveBeenCalled();
    expect(destroyAssistant).not.toHaveBeenCalled();
  });

  it("moves a mounted document panel into the compact overlay and back", () => {
    const elements = createShellRegions();
    const destroy = vi.fn();
    const review = { ...createMountedPanel("review", destroy), side: "document" } satisfies ClassicEditorSidebarPanelContribution;

    renderSidebars(elements, [review], createContext(null, "canvas", vi.fn(), "review"));
    const original = elements.documentSidebar.firstElementChild;
    elements.root.dataset.layout = "compact";
    renderSidebars(elements, [review], createContext(null, "canvas", vi.fn(), "review"));
    expect(elements.rightSidebar.firstElementChild).toBe(original);
    expect(elements.rightSidebar.hidden).toBe(false);
    expect(elements.documentSidebar.hidden).toBe(true);

    delete elements.root.dataset.layout;
    renderSidebars(elements, [review], createContext(null, "canvas", vi.fn(), "review"));
    expect(elements.documentSidebar.firstElementChild).toBe(original);
    expect(destroy).not.toHaveBeenCalled();

    destroyRenderedSidebars(elements);
    expect(destroy).toHaveBeenCalledOnce();
  });
});

/**
 * Creates the shell-region subset required by sidebar rendering.
 *
 * @returns Stable left and right sidebar hosts.
 */
function createShellRegions(): ClassicEditorShellRegions {
  return {
    root: document.createElement("section"),
    leftSidebar: document.createElement("aside"),
    rightSidebar: document.createElement("aside"),
    documentSidebar: document.createElement("aside")
  } as ClassicEditorShellRegions;
}

/**
 * Creates the render-context facts consumed by sidebar reconciliation.
 *
 * @param activePanelId - Selected right-sidebar panel id.
 * @param backend - Active mounted backend.
 * @param closeSidebar - Observable right-panel close operation.
 * @param documentPanelId - Selected panel beside the paper.
 * @param rightVisible - Whether the right sidebar is open.
 * @returns Minimal Classic render context.
 */
function createContext(
  activePanelId: string | null,
  backend: "canvas" | "svg",
  closeSidebar = vi.fn(),
  documentPanelId: string | null = null,
  rightVisible = true
): ClassicEditorRenderContext {
  return {
    ownerDocument: document,
    backend,
    locale: "en",
    ui: {
      closeSidebar,
      state: {
        leftSidebar: {
          visible: false,
          activePanelId: null,
          targetId: null,
          navigationRevision: 0
        },
        rightSidebar: {
          visible: rightVisible,
          activePanelId,
          targetId: null,
          navigationRevision: 0
        },
        documentSidebar: {
          visible: documentPanelId !== null,
          activePanelId: documentPanelId,
          targetId: null,
          navigationRevision: 0
        }
      }
    }
  } as unknown as ClassicEditorRenderContext;
}

/**
 * Creates one mounted panel fixture with observable cleanup.
 *
 * @param id - Stable panel id and visible body text.
 * @param destroy - Cleanup spy returned by the mounted lifecycle.
 * @returns Sidebar contribution fixture.
 */
function createMountedPanel(
  id: string,
  destroy: () => void
): ClassicEditorSidebarPanelContribution {
  return {
    kind: "sidebar-panel",
    id,
    side: "right",
    label: id,
    render(context) {
      const body = context.ownerDocument.createElement("p");
      body.textContent = id;
      return { element: body, destroy };
    }
  };
}
