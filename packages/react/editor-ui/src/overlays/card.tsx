import { createContext, useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuireCard, QuireOverlayProvider, QuireToolbar } from "@quirekit/ui-react";
import { bindEditorUIContextCard, type EditorUIContextCardPlacement } from "@quirekit/editor-ui/controls";
import type { ContextCardProps } from "./types";

/** Themed tooltip target for actions, including document-local overlays. */
export const CardPortal = createContext<HTMLElement | null>(null);

/** @param props Host fragments and optional clipping root. @returns A toolbar tracking the current target. */
export function EditorUIContextCard(props: ContextCardProps) {
  const { root, label, show, resolveAnchor, revision, documentHost, leading, children, body } = props;
  const [place, setPlace] = useState<EditorUIContextCardPlacement>();
  const viewport = props.boundary?.() ?? props.viewport;
  const binding = useRef<ReturnType<typeof bindEditorUIContextCard> | undefined>(undefined);
  const element = useRef<HTMLDivElement | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; });
  const attach = useCallback((node: HTMLDivElement | null) => {
    element.current = node;
    binding.current?.attach(node);
  }, []);
  useLayoutEffect(() => {
    setPlace(undefined);
    if (!show) return;
    const host = bindEditorUIContextCard({
      props: { ...latest.current, keepOpenWithin: () => latest.current.keepOpenWithin?.() ?? null },
      layer: documentHost, viewport, change: setPlace, dismiss: () => latest.current.onClose()
    });
    binding.current = host;
    host.attach(element.current);
    return () => { host.destroy(); binding.current = undefined; };
  }, [show, root, viewport, resolveAnchor, revision, documentHost]);
  if (!show || !place) return null;
  const target = documentHost ?? root;
  const surface = <div ref={attach} {...props.surfaceAttributes} className="qk-editor-context-card-surface"
    data-local={documentHost ? "" : undefined} style={place} onPointerDown={event => event.stopPropagation()}>
    <QuireCard variant="raised" density="compact" role="dialog" aria-label={label}
      className={body != null ? "qk-editor-context-card has-body" : "qk-editor-context-card"}>
      <div className="qk-editor-context-card__header">
        {leading != null && <div className="qk-editor-context-card__leading">{leading}</div>}
        {leading != null && children != null && <span className="qk-editor-context-card__divider" aria-hidden="true"/>}
        {children != null && <QuireToolbar className="qk-editor-context-card__actions" label={label} variant="plain"
          overflow="visible" align="start" preserveFocus>{children}</QuireToolbar>}
      </div>
      {body != null && <div className="qk-editor-context-card__body">{body}</div>}
    </QuireCard>
  </div>;
  return createPortal(<CardPortal.Provider value={target}>{documentHost
    ? <QuireOverlayProvider target={target} strategy="absolute">{surface}</QuireOverlayProvider>
    : surface}</CardPortal.Provider>, target);
}
