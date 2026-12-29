import type { Editor } from "@quirekit/core";

const owners = new WeakMap<Editor, { root: HTMLElement; hide: () => void }>();
const observers = new WeakMap<Editor, Set<(root: HTMLElement | null) => void>>();
const suspended = new WeakMap<Editor, number>();

/** @param editor - Document session. @returns Whether a foreground task supersedes incidental hover. */
export function blockHoverToolsSuspended(editor: Editor): boolean { return suspended.has(editor); }

/** @param editor - Document session. @param publish - Reflect the active object in other toolbars. @returns Observer cleanup. */
export function observeBlockObjectOwner(editor: Editor, publish: (root: HTMLElement | null) => void): () => void {
  const listeners = observers.get(editor) ?? new Set();
  observers.set(editor, listeners);
  listeners.add(publish);
  publish(owners.get(editor)?.root ?? null);
  return () => { listeners.delete(publish); };
}

/** @param editor - Document session. @param root - Entered object. @param hide - Local cleanup. @returns Whether this surface owns the tools. */
export function claimBlockObjectToolbar(editor: Editor, root: HTMLElement, hide: () => void): boolean {
  if (suspended.has(editor)) return false;
  const current = owners.get(editor);
  if (current?.root === root) return true;
  current?.hide();
  owners.set(editor, { root, hide });
  observers.get(editor)?.forEach(publish => publish(root));
  return true;
}

/** @param editor - Document session. @param root - Leaving object, which cannot dismiss a newer owner. */
export function releaseBlockObjectToolbar(editor: Editor, root: HTMLElement): void {
  const current = owners.get(editor);
  if (current?.root !== root) return;
  owners.delete(editor);
  current.hide();
  observers.get(editor)?.forEach(publish => publish(null));
}

/** @param editor - Document whose foreground task owns the interaction. @returns Releases only this task's suspension. */
export function suspendBlockObjectToolbars(editor: Editor): () => void {
  const current = owners.get(editor);
  suspended.set(editor, (suspended.get(editor) ?? 0) + 1);
  if (current) releaseBlockObjectToolbar(editor, current.root);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    const count = suspended.get(editor)!;
    if (count === 1) suspended.delete(editor);
    else suspended.set(editor, count - 1);
  };
}

/**
 * @param editor - Document session.
 * @param viewport - Source event boundary.
 * @param position - Current media node, independent of the rich object owner.
 * @param publish - Hide image tools while another object owns the foreground.
 * @returns Detaches the shared owner and activation listeners.
 */
export function bindBlockMediaOwnership(editor: Editor, viewport: HTMLElement, position: () => number | undefined,
  publish: (covered: boolean) => void): () => void {
  const release = observeBlockObjectOwner(editor, owner => publish(!!owner));
  /** @param event - Focus or pointer returning to the selected image. */
  function activate(event: Event): void {
    const other = owners.get(editor);
    if (!other || !(event.target instanceof Node)) return;
    const pos = position();
    if (pos !== undefined && editor.mountedView?.nodeDOM?.(pos)?.contains(event.target)) releaseBlockObjectToolbar(editor, other.root);
  }
  viewport.addEventListener("focusin", activate);
  viewport.addEventListener("pointerover", activate);
  return () => {
    release();
    viewport.removeEventListener("focusin", activate);
    viewport.removeEventListener("pointerover", activate);
  };
}
