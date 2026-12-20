import { resolveFloatingPanelLayout, type QuireKitFloatingPanelPosition } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuireIconButton } from "../button/button";
import { QuireIcon } from "../providers/icon";
import { cx } from "../shared/classes";
import type { QuireFloatingPanelProps } from "./types";

/** @param props - Root, scroll viewport and local actions. @returns A bounded utility panel in root coordinates. */
export function QuireFloatingPanel({ root, viewport, title, closeLabel, open, children, className, style, onClose,
  onKeyDown, onPointerDown, ...attrs }: QuireFloatingPanelProps) {
  const card = useRef<HTMLElement>(null);
  const [position, move] = useState<QuireKitFloatingPanelPosition | null>(null);
  const drag = useRef<{ id: number; header: HTMLElement; x: number; y: number } | null>(null);
  const [size, resize] = useState({ x: 0, y: 0, width: 0, height: 0, card: 0 });
  const layout = resolveFloatingPanelLayout(size, size.card, position);
  /** Release native capture before detaching a surface. */
  function end() {
    const active = drag.current;
    drag.current = null;
    if (active?.header.hasPointerCapture(active.id)) active.header.releasePointerCapture(active.id);
  }
  useLayoutEffect(() => {
    if (!open || !card.current) return;
    const host = viewport ?? root;
    /** Translate client bounds into the root's local scroll coordinates. */
    function measure() {
      const rect = host.getBoundingClientRect(), parent = root.getBoundingClientRect();
      resize({ x: rect.left + host.clientLeft - parent.left - root.clientLeft + root.scrollLeft,
        y: rect.top + host.clientTop - parent.top - root.clientTop + root.scrollTop,
        width: host.clientWidth, height: host.clientHeight, card: card.current?.offsetHeight ?? 0 });
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of new Set([root, host, card.current])) observer.observe(element);
    root.addEventListener("scroll", measure, { passive: true });
    return () => { observer.disconnect(); root.removeEventListener("scroll", measure); end(); };
  }, [open, root, viewport]);
  if (!open || !root) return null;
  return createPortal(<section {...attrs} ref={card} className={cx("qk-floating-panel", className)}
    aria-modal="false" role="dialog" aria-label={title} style={{ ...style, width: layout.width, maxHeight: layout.maxHeight,
      transform: "translate(" + layout.x + "px, " + layout.y + "px)" }}
    onKeyDown={e => {
      onKeyDown?.(e);
      if (e.key !== "Escape" || e.nativeEvent.isComposing || e.defaultPrevented) return;
      e.preventDefault(); e.stopPropagation(); onClose?.();
    }} onPointerDown={e => { e.stopPropagation(); onPointerDown?.(e); }}>
    <header className="qk-floating-panel__header" onPointerDown={e => {
      if (e.button !== 0 || (e.target as Element).closest("button")) return;
      e.preventDefault();
      end();
      drag.current = { id: e.pointerId, header: e.currentTarget, x: layout.x - e.clientX, y: layout.y - e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={e => {
      const active = drag.current;
      if (active?.id === e.pointerId) move(resolveFloatingPanelLayout(size, size.card, { x: active.x + e.clientX, y: active.y + e.clientY }));
    }} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <h2 className="qk-floating-panel__title">{title}</h2>
      <QuireIconButton inline className="qk-panel-close" label={closeLabel} title={closeLabel} onClick={() => onClose?.()}><QuireIcon name="close" size={16} /></QuireIconButton>
    </header>{children}
  </section>, root);
}
