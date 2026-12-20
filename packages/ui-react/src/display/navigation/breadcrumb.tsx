import { projectBreadcrumb } from "@quirekit/ui/shared";
import { useEffect, useRef, useState } from "react";
import { withRef } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import {
  QuirePopoverCloseTrigger, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTitle, QuirePopoverTrigger
} from "../../popover/popover";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { QuireBreadcrumbProps } from "./types";

/** @param props - Root-to-current hierarchy and link renderers. @returns A navigation landmark for non-empty paths. */
export const QuireBreadcrumb = /* @__PURE__ */ withRef(function QuireBreadcrumb({ items, maxItems, ariaLabel, renderItem, renderLeading, renderTrailing,
  separator, onNavigate, className, ...rest }: QuireBreadcrumbProps) {
  const text = useQuireKitMessages("breadcrumb");
  const [open, setOpen] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [items, maxItems]);
  if (!items.length) return null;
  const projection = projectBreadcrumb(items.length, maxItems);

  /** @returns The first navigable segment, falling back to the dismiss action. */
  function initialFocus() {
    return surface.current?.querySelector<HTMLElement>("a[href]") ?? surface.current?.querySelector("button") ?? null;
  }

  /** @param index - Original location. @returns A link only for an enabled destination. */
  function crumb(index: number) {
    const item = items[index]!;
    const current = index === items.length - 1;
    const context = { item, index, current };
    const content = renderItem ? renderItem(context) : <>
      {renderLeading && <span className="qk-breadcrumb__adornment">{renderLeading(context)}</span>}
      <span className="qk-breadcrumb__label">{item.label}</span>
      {renderTrailing && <span className="qk-breadcrumb__adornment">{renderTrailing(context)}</span>}
    </>;
    if (!item.href || item.disabled) {
      return <span className="qk-breadcrumb__link" aria-current={current ? "page" : undefined}
        aria-disabled={item.disabled || undefined}>{content}</span>;
    }
    return <a className="qk-breadcrumb__link" href={item.href} target={item.target}
      rel={item.rel ?? (item.target === "_blank" ? "noopener noreferrer" : undefined)}
      aria-current={current ? "page" : undefined} onClick={event => {
        setOpen(false);
        onNavigate?.(item, event);
      }}>{content}</a>;
  }

  return <nav {...rest} className={cx("qk-breadcrumb", className)} aria-label={ariaLabel ?? text.label}>
    <ol className="qk-breadcrumb__list">
      {projection.visible.map((index, position) => <li key={index === null ? "overflow" : "item:" + items[index]!.key}
        className="qk-breadcrumb__item">
        {position > 0 && <span className="qk-breadcrumb__separator" aria-hidden="true">
          {separator ?? <svg className="qk-breadcrumb__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>}
        </span>}
        {index !== null ? crumb(index)
          : <QuirePopoverRoot open={open} onOpenChange={setOpen} initialFocusEl={initialFocus}>
            <QuirePopoverTrigger asChild>
              <QuireIconButton label={text.overflow} size="xs">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" />
                </svg>
              </QuireIconButton>
            </QuirePopoverTrigger>
            <QuirePopoverContent showArrow={false} className="qk-breadcrumb__popover">
              <div ref={surface} className="qk-breadcrumb__surface">
                <div className="qk-breadcrumb__header">
                  <QuirePopoverTitle>{text.overflow}</QuirePopoverTitle>
                  <QuirePopoverCloseTrigger label={text.closeOverflow} />
                </div>
                <ol className="qk-breadcrumb__hidden-list">
                  {projection.hidden.map(hidden => <li key={items[hidden]!.key} className="qk-breadcrumb__hidden-item">
                    {crumb(hidden)}
                  </li>)}
                </ol>
              </div>
            </QuirePopoverContent>
          </QuirePopoverRoot>}
      </li>)}
    </ol>
  </nav>;
});
