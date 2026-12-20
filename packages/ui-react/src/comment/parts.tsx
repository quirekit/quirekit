import { layoutQuireCommentRail } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { withRef } from "../shared/react";
import { QuireIconButton } from "../button/button";
import { QuireIcon } from "../providers/icon";
import { QuireTooltipRoot, QuireTooltipContent, QuireTooltipTrigger } from "../tooltip/tooltip";
import type { QuireCommentActionProps, QuireCommentRailProps } from "./types";

/** @param props - Icon and accessible name. @returns A compact action with tooltip. */
export const QuireCommentAction = /* @__PURE__ */ withRef(function QuireCommentAction({ icon, ...rest }: QuireCommentActionProps) {
  return <QuireTooltipRoot placement="top">
    <QuireTooltipTrigger asChild><QuireIconButton {...rest} size="xs"><QuireIcon name={icon} /></QuireIconButton></QuireTooltipTrigger>
    <QuireTooltipContent content={rest.label} />
  </QuireTooltipRoot>;
});

/** @param props - Measured card anchors. @returns Collision-free rail. */
export function QuireCommentRail({ items, height = 0, gap = 12, renderItem }: QuireCommentRailProps) {
  const rail = useRef<HTMLDivElement>(null);
  const [heights, resize] = useState(() => new Map<string, number>());
  const ids = JSON.stringify(items.map(item => item.id));
  useLayoutEffect(() => {
    if (!rail.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(entries => resize(known => {
      const next = new Map(known);
      for (const { target, borderBoxSize } of entries) {
        const key = target.getAttribute("data-anchor");
        if (key !== null) next.set(key, borderBoxSize?.[0]?.blockSize ?? target.getBoundingClientRect().height);
      }
      return next;
    }));
    for (const child of rail.current.children) observer.observe(child);
    return () => observer.disconnect();
  }, [ids]);
  const layout = layoutQuireCommentRail(items.map(item => ({
    anchorTop: item.anchorTop, cardHeight: heights.get(item.id) ?? 0
  })), height, gap);
  return <div ref={rail} className="qk-comment-rail" style={{ minHeight: layout.railHeight }}>
    {items.map((item, index) => <div key={item.id} data-anchor={item.id} className="qk-comment-rail__item"
      data-measured={heights.has(item.id) || undefined} style={{ insetBlockStart: layout.cardTops[index] }}>
      {renderItem(item)}
    </div>)}
  </div>;
}
