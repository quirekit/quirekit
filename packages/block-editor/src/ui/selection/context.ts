import type { Editor } from "@quirekit/core";
import { captureNoteTarget, executeNoteAction } from "../../notes/target";
import { captureBlockRule } from "../../rule/commands";
import type { BlockRuleTarget } from "../../rule/types";
import { executeBlockRule } from "./actions";
import type { BlockSelectionAnchor, BlockSelectionTarget, BlockSelectionTools } from "./types";

/**
 * @param editor - Canonical selection owner.
 * @param onTarget - Publish a changed note or rule once per document and source position.
 * @param onAnchor - Publish client geometry only after the retained View has committed it.
 * @returns One selection observer shared by both kinds of contextual controls.
 */
export function bindBlockSelectionTools(editor: Editor, onTarget: (next: BlockSelectionTarget | null) => void,
  onAnchor: (next: BlockSelectionAnchor | null) => void): BlockSelectionTools {
  let target: BlockSelectionTarget | null = null;
  let source: BlockRuleTarget | null = null;
  let pending = false;
  let releaseGeometry: (() => void) | undefined;
  /** @returns Geometry of the current source end, without scanning other notes or the document. */
  function measure(): BlockSelectionAnchor | null {
    const dom = target && editor.mountedView?.nodeDOM?.(target.pos);
    const box = dom?.nodeType === 1 && dom.isConnected ? (dom as HTMLElement).getBoundingClientRect() : null;
    if (target && !box) pending = true;
    const anchor = box ? { x: box.left, y: box.top, rects: [{ x: box.left, y: box.top, width: box.width, height: box.height }] } : null;
    onAnchor(anchor);
    return anchor;
  }
  /** Resolves the source only after View commits; undo can restore nodes after the Core notification. */
  function flush(): void {
    if (!pending) return;
    pending = false;
    measure();
  }
  /** Reuses geometry for caret movement within the same note and duplicate transaction/update notifications. */
  function sync(): void {
    const next = editor.isEditable && !editor.isDestroyed ? captureBlockRule(editor) ?? captureNoteTarget(editor) : null;
    if (next?.doc === target?.doc && next?.pos === target?.pos) return;
    target = next;
    onTarget(next);
    pending = !!next;
    onAnchor(null);
  }
  /** Binds the current View after a mount or restoration and resolves its initial committed geometry. */
  function mount(): void {
    releaseGeometry?.();
    releaseGeometry = editor.mountedView?.onGeometryUpdate?.(flush);
    sync(); pending = !!target; flush();
  }
  /** Releases the old View before it is replaced, without retaining a detached anchor. */
  function unmount(): void {
    releaseGeometry?.(); releaseGeometry = undefined;
    onAnchor(null); pending = !!target;
  }
  editor.on("transaction", sync); editor.on("update", sync);
  editor.on("mount", mount); editor.on("unmount", unmount); mount();
  return {
    measure,
    /** Capture the source of a menu before a portalled control takes focus. */
    opened() { source = target; },
    /** @param value - The selected menu or toolbar item. */
    execute(value) {
      if (!target) return;
      if (target.node.type.name === "horizontalRule") {
        const current = value === "delete" ? target : source;
        if (current) executeBlockRule(editor, current, value);
      } else if (value === "navigate" || value === "delete") executeNoteAction(editor, target, value);
    },
    /** Release listeners before replacing this editor. */
    destroy() {
      editor.off("transaction", sync); editor.off("update", sync);
      editor.off("mount", mount); editor.off("unmount", unmount); unmount();
    }
  };
}
