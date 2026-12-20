import { connectScrollArea, scrollToAreaEdge } from "@quirekit/ui/shared";
import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
import type { QuireScrollAreaProps } from "./types";

/** @param props - Scroll axes, accessibility and native content. @returns A scrollable viewport with synchronized tracks. */
export const QuireScrollArea = /* @__PURE__ */ withRef(function QuireScrollArea(props: QuireScrollAreaProps) {
  const {
    axis = "vertical", scrollbarVisibility = "auto", size = "sm", label, viewportClass, contentClass,
    ref, className, children, onScroll, ...rest
  } = props;
  const root = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLDivElement>(null);
  const vertical = useRef<HTMLDivElement>(null);
  const horizontal = useRef<HTMLDivElement>(null);
  const verticalThumb = useRef<HTMLDivElement>(null);
  const horizontalThumb = useRef<HTMLDivElement>(null);
  const report = useRef(onScroll);
  useLayoutEffect(() => { report.current = onScroll; }, [onScroll]);

  // Reconnect only when the set of rendered tracks changes, keeping scroll events outside React state.
  useLayoutEffect(() => connectScrollArea({
    root: root.current, viewport: viewport.current, content: content.current, corner: corner.current,
    bars: { vertical: vertical.current, horizontal: horizontal.current },
    thumbs: { vertical: verticalThumb.current, horizontal: horizontalThumb.current }
  }, (x, y) => report.current?.({ x, y })), [axis]);

  useImperativeHandle(ref, () => ({
    getViewportElement: () => viewport.current,
    scrollTo: details => viewport.current?.scrollTo(details),
    scrollToEdge: (edge, behavior) => scrollToAreaEdge(viewport.current, edge, behavior)
  }), []);

  return <div {...rest} ref={root} data-scope="scroll-area" data-part="root"
    className={cx("qk-scroll-area", "qk-scroll-area--" + axis, "qk-scroll-area--" + scrollbarVisibility, className)}>
    <div ref={viewport} data-scope="scroll-area" data-part="viewport" role={label === undefined ? "presentation" : "region"}
      aria-label={label} tabIndex={label === undefined ? undefined : 0} className={cx("qk-scroll-area__viewport", viewportClass)}>
      <div ref={content} data-scope="scroll-area" data-part="content" role="presentation"
        className={cx("qk-scroll-area__content", contentClass)} style={axis === "vertical" ? undefined : { minWidth: "fit-content" }}>
        {children}
      </div>
    </div>
    {(["vertical", "horizontal"] as const).map(direction => (direction === axis || axis === "both") &&
      <div key={direction} ref={direction === "vertical" ? vertical : horizontal}
        data-scope="scroll-area" data-part="scrollbar" data-orientation={direction}
        className={cx("qk-scroll-area__scrollbar", "qk-scroll-area__scrollbar--" + direction, "qk-scroll-area__scrollbar--" + size)}>
        <div ref={direction === "vertical" ? verticalThumb : horizontalThumb}
          data-scope="scroll-area" data-part="thumb" data-orientation={direction} className="qk-scroll-area__thumb" />
      </div>)}
    {axis === "both" && <div ref={corner} data-scope="scroll-area" data-part="corner" className="qk-scroll-area__corner" />}
  </div>;
});
