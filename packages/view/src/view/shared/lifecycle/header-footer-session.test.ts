// @vitest-environment happy-dom
import type { QuireEditor } from "@quirekit/core";
import type { QuireInteractionSelectionTarget, QuireLayoutNode, QuireLayoutSnapshot } from "@quirekit/view-engine";
import { describe, expect, it, vi } from "vitest";
import { createMountedHeaderFooterSessionLifecycle } from "./header-footer-session";

describe("header/footer session after a document change", () => {
  it("moves to the story the edited page shows once its section switched stories", async () => {
    const fixture = createFixture([footer(3, "shared", 10, 200)]);
    await fixture.change([footer(1, "shared", 10, 0), footer(3, "own", 40, 200)], 41);

    expect(fixture.lifecycle.controller.getSession()).toMatchObject({ sourceId: "own", visualInstanceId: "page:3:own" });
    expect(fixture.claimRouting).toHaveBeenCalledTimes(1);
    expect(fixture.claimRouting.mock.calls[0]![0].region).toMatchObject({ visualInstanceId: "page:3:own" });
    expect(fixture.dispatchTransaction).not.toHaveBeenCalled();
  });

  it("leaves the story when the visible page no longer shows it", async () => {
    const fixture = createFixture([footer(3, "shared", 10, 200)]);
    await fixture.change([footer(3, "own", 40, 200)], 11);

    expect(fixture.lifecycle.controller.getSession()).toBeNull();
    expect(fixture.clearRouting).toHaveBeenCalled();
    expect(fixture.dispatchTransaction).toHaveBeenCalledTimes(1);
  });

  it("keeps the session while its page is scrolled out of sight", async () => {
    const fixture = createFixture([footer(3, "shared", 10, 200)]);
    await fixture.change([], 11, { x: 0, y: 5000, width: 800, height: 600 });

    expect(fixture.lifecycle.controller.getSession()).toMatchObject({ sourceId: "shared" });
  });

  it("ends the session without moving a selection that went to the body", async () => {
    const fixture = createFixture([footer(3, "shared", 10, 200)]);
    await fixture.change([footer(3, "shared", 10, 200)], 2);

    expect(fixture.lifecycle.controller.getSession()).toBeNull();
    expect(fixture.dispatchTransaction).not.toHaveBeenCalled();
    expect(fixture.resumeInput).toHaveBeenCalled();
  });
});

/**
 * Enters the first footer and exposes later document changes.
 *
 * @param initial - Bands laid out when the session starts.
 * @returns Session lifecycle, its observers, and a change driver.
 */
function createFixture(initial: readonly QuireLayoutNode[]) {
  const pm: { doc: object; selection: { head: number; [key: string]: unknown }; tr: Record<string, unknown> } = { doc: {}, selection: { head: 11, $head: { node: () => ({ type: { name: pm.selection.head < 10 ? "section" : "store" } }) }, getBookmark: () => ({ resolve: () => ({}) }) }, tr: {} };
  pm.tr.setSelection = pm.tr.setMeta = () => pm.tr;
  const dispatchTransaction = vi.fn();
  const editor = { state: { pm, doc: { nodeAt: () => null } }, dispatchTransaction, extensionManager: { extensions: [] } } as unknown as QuireEditor;
  let snapshot = createSnapshot(initial, pm.doc);
  const clearRouting = vi.fn(), resumeInput = vi.fn();
  const claimRouting = vi.fn<(target: QuireInteractionSelectionTarget) => void>();
  const lifecycle = createMountedHeaderFooterSessionLifecycle({
    editor, root: document.createElement("div"), overlayHost: document.createElement("div"),
    getInteractionSnapshot: () => snapshot as never, render: vi.fn(), readInputBinding: () => undefined,
    isDrawingTextActive: () => false, clearRouting, claimRouting, resumeInput
  });
  const { layoutOwner, rect } = initial[0]!;
  lifecycle.controller.preparePointerSelection({
    domain: "text", commandTarget: "editable-text", hitKind: "position",
    region: layoutOwner!.region, source: layoutOwner!.source, referenceRect: rect
  } as QuireInteractionSelectionTarget, 2);
  return { lifecycle, clearRouting, claimRouting, resumeInput, dispatchTransaction,
    /** @param children - Bands after the change. @param head - Selection after it. @param viewport - Visible area. */
    async change(children: readonly QuireLayoutNode[], head: number, viewport?: QuireLayoutSnapshot["viewportRect"]) {
      pm.doc = {};
      pm.selection.head = head;
      snapshot = createSnapshot(children, pm.doc, viewport);
      lifecycle.refresh();
      await Promise.resolve();
    } };
}

/**
 * @param page - Page index. @param story - Story id. @param from - Story start. @param y - Band top.
 * @returns One laid-out footer occurrence with an empty line.
 */
function footer(page: number, story: string, from: number, y: number): QuireLayoutNode {
  const range = { from, to: from + 2 };
  const rect = { x: 100, y, width: 200, height: 24 };
  const layoutOwner = {
    region: { rootId: { value: story }, regionId: { value: story }, kind: "footer" as const, visualInstanceId: `page:${page}:${story}`,
      commandOwner: { position: page, nodeType: "section" } },
    source: { sourceId: story, range },
    capabilities: { editable: true, selectable: true, focusable: true, copyable: true, commandable: true, accessible: true }
  };
  return { id: `${page}:${story}`, kind: "block", range, rect, layoutOwner, children: [{
    id: `${page}:${story}:line`, kind: "block", range, rect, layoutOwner, textFragments: [{
      id: `${page}:${story}:text`, text: "", range: { from: from + 1, to: from + 1 }, rect: { ...rect, width: 0 },
      font: "16px sans-serif", lineHeight: 24, baseline: y + 20,
      caretStops: [{ position: { pos: from + 1, bias: 0 }, localX: 0 }]
    }]
  }] } as unknown as QuireLayoutNode;
}

/**
 * @param children - Laid-out bands. @param doc - Document the layout came from. @param viewportRect - Visible area.
 * @returns Minimal interaction snapshot with pages 1 and 3.
 */
function createSnapshot(children: readonly QuireLayoutNode[], doc: object,
  viewportRect = { x: 0, y: 0, width: 800, height: 600 }): QuireLayoutSnapshot {
  const rect = { x: 0, y: 0, width: 800, height: 2000 };
  return {
    root: { id: "root", kind: "root", range: { from: 0, to: 100 }, rect, children },
    pages: [1, 3].map((pageIndex, index) => ({ pageIndex, pageRect: { x: 0, y: index * 180, width: 800, height: 150 },
      bodyRect: { x: 40, y: index * 180, width: 700, height: 10 } })),
    documentRect: rect, viewportRect, domOverlays: [], hitTargets: [], state: { pm: { doc } }
  } as unknown as QuireLayoutSnapshot;
}
