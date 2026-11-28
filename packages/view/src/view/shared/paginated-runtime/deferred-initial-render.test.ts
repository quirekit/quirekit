import { createEditor } from "@quirekit/core";
import { TextSelection } from "@quirekit/pm";
import { StarterKit } from "@quirekit/starter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCanvasMountedView } from "../../canvas/mount";
import { createSvgMountedView } from "../../svg/mount";
import { FakeCanvasMountDocument } from "../../../../test-support/mount/canvas";
import { FakeSvgMountDocument } from "../../../../test-support/mount/svg";

const cleanups: Array<() => void> = [];
afterEach(() => cleanups.splice(0).forEach(cleanup => cleanup()));

/**
 * Mounts one paginated backend with a deferred first render.
 *
 * @param kind - Paginated backend mode.
 * @param deferInitialRender - Whether the host releases the first render.
 * @returns Editor, view and render spy.
 */
function mount(kind: "canvas" | "svg", deferInitialRender: boolean) {
  const editor = createEditor({
    extensions: [StarterKit],
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "abcdef" }] }] }
  });
  const document = kind === "canvas" ? new FakeCanvasMountDocument() : new FakeSvgMountDocument();
  const onRender = vi.fn();
  const view = (kind === "canvas" ? createCanvasMountedView : createSvgMountedView)({
    editor,
    id: `deferred-${kind}`,
    status: "primary",
    element: document.createElement("section") as unknown as HTMLElement,
    ownerDocument: document as unknown as Document,
    runtime: { width: 320, height: 200, deferInitialRender, onRender }
  });
  cleanups.push(() => { view.destroy(); editor.destroy(); });
  return { editor, view, onRender };
}

for (const kind of ["canvas", "svg"] as const) {
  describe(`${kind} deferred initial render`, () => {
    it("renders during construction unless deferred", () => {
      expect(mount(kind, false).onRender).toHaveBeenCalledOnce();
    });

    it("lays out once on release, covering every update requested before it", () => {
      const { editor, view, onRender } = mount(kind, true);
      editor.view.dispatch(editor.state.pm.tr.insertText("x", 1));
      editor.view.dispatch(editor.state.pm.tr.setSelection(TextSelection.create(editor.state.pm.doc, 3)));
      view.refreshFontMetrics?.();
      expect(onRender).not.toHaveBeenCalled();

      view.releaseInitialRender?.();
      expect(onRender).toHaveBeenCalledOnce();
      expect(onRender.mock.calls[0]![0]).toMatchObject({ reason: "initial" });
      expect(view.coordsAtPos(1)).toBeDefined();

      view.releaseInitialRender?.();
      expect(onRender).toHaveBeenCalledOnce();
    });

    it("renders at once when geometry is read before release", () => {
      const { view, onRender } = mount(kind, true);
      expect(onRender).not.toHaveBeenCalled();
      expect(() => view.coordsAtPos(1)).not.toThrow();
      expect(onRender).toHaveBeenCalledOnce();
      view.releaseInitialRender?.();
      expect(onRender).toHaveBeenCalledOnce();
    });

    it("ignores a release after destroy", () => {
      const { view, onRender } = mount(kind, true);
      view.destroy();
      view.releaseInitialRender?.();
      expect(onRender).not.toHaveBeenCalled();
    });
  });
}
