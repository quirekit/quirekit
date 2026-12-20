import { revealElement, scrollLeftIcon, scrollRightIcon } from "@quirekit/ui/shared";
import { useRef } from "react";
import { QuireIconButton } from "../../button/button";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { useScroll } from "../../shared/scroll";
import type { HorizontalStripProps } from "./types";

/** @param props - A file row and optional page labels. @returns A single native scroll viewport with logical edge actions. */
export function HorizontalStrip({ enabled = false, previousLabel, nextLabel, children }: HorizontalStripProps) {
  const text = useQuireKitMessages("attachment");
  const viewport = useRef<HTMLDivElement>(null);
  const edges = useScroll(viewport, enabled);

  /** @param step - Logical page direction. @returns A keyboard-accessible overflow control. */
  function arrow(step: -1 | 1) {
    const previous = step < 0;
    return edges.overflow && <QuireIconButton className={"qk-horizontal-strip__" + (previous ? "previous" : "next")}
      shape="circle" size="xs" variant="outline" label={previous ? previousLabel ?? text.previous : nextLabel ?? text.next}
      disabled={previous ? !edges.previous : !edges.next} onClick={() => edges.scroll(step)}
      onPointerDown={event => { if (event.pointerType === "mouse" && event.button === 0) event.preventDefault(); }}>
      <QuireIcon data={previous !== edges.rtl ? scrollLeftIcon : scrollRightIcon} size={12} />
    </QuireIconButton>;
  }

  return <div className="qk-horizontal-strip" data-qk-horizontal-strip="" data-enabled={enabled} data-overflow={edges.overflow}
    onFocus={event => {
      const { target, currentTarget } = event;
      if (!enabled || !viewport.current?.contains(target) || target.closest("[data-qk-horizontal-strip]") !== currentTarget) return;
      const popup = target.closest('[data-scope="popover"][data-part="content"], [role="menu"], [role="listbox"]');
      if (popup && viewport.current.contains(popup)) return;
      revealElement(target, viewport.current, edges.rtl);
    }}>
    <div ref={viewport} className="qk-horizontal-strip__viewport">
      <div className="qk-horizontal-strip__content">{children}</div>
    </div>
    {arrow(-1)}{arrow(1)}
  </div>;
}
