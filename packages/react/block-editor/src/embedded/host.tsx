import { Suspense, useLayoutEffect, useState, type ReactNode } from "react";
import { ownGraphicRequest } from "@quirekit/graphic-dialogs-react";
import type { Editor } from "@quirekit/core-react";
import { restoreBlockEditorFocus } from "@quirekit/block-editor/controls";
import type { EmbeddedTask } from "./types";

const hosts = new WeakMap<Editor,(task: EmbeddedTask | null) => void>();

/**
 * @param editor - Instance owning the original selection.
 * @param request - Mapped host selection, revocable before the module resolves.
 * @param render - Native editor dialog factory.
 * @returns A close handle valid independently of the current host.
 */
export function openEmbeddedTask<R extends {release():void}>(editor: Editor, request: R, render: (done: () => void, draft:R) => ReactNode) {
  const draft = ownGraphicRequest(request);
  const publish = hosts.get(editor);
  let pending = true;
  /** Dispose the target once, even when a late import resolves after unmount. */
  function close() {
    if (!pending) return;
    pending = false;
    draft.release();
    if (publish && hosts.get(editor) === publish) publish(null);
  }
  if (!publish) close();
  else publish({ close, view:render(() => {
    if (!pending) return;
    close();
    restoreBlockEditorFocus(editor);
  },draft) });
  return {close};
}

/** @param props - Owning editor. @returns Only the selected embedded editor is mounted. */
export function BlockEmbeddedHost({editor}: {editor: Editor}) {
  const [view, setView] = useState<ReactNode>(null);
  useLayoutEffect(() => {
    let current: EmbeddedTask | null = null, frame = 0;
    hosts.set(editor, task => {
      if (task) current?.close();
      current = task;
      cancelAnimationFrame(frame);
      setView(null);
      // Allow the launching menu to relinquish its focus scope before the dialog claims it.
      if (task) frame = requestAnimationFrame(() => setView(task.view));
    });
    return () => {
      hosts.delete(editor);
      cancelAnimationFrame(frame);
      current?.close();
    };
  },[editor]);
  return <Suspense fallback={null}>{view}</Suspense>;
}
