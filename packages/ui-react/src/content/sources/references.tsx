import type { QuireKitSource } from "@quirekit/ui/shared";
import { useEffect, useState } from "react";
import { withRef } from "../../shared/react";
import { QuireButton } from "../../button/button";
import { QuireCollapsible } from "../../navigation";
import {
  QuirePopoverContent, QuirePopoverDescription, QuirePopoverRoot, QuirePopoverTitle, QuirePopoverTrigger
} from "../../popover/popover";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireInlineCitationProps, QuireSourcesProps } from "./types";

/** @param source - Selected reference. @returns A navigation request without any implicit URL visit. */
function destination(source: QuireKitSource) {
  return { sourceId: source.id, ...(source.href === undefined ? {} : { href: source.href }) };
}

/** @param props - Ordered bibliography and host navigation. @returns A labelled disclosure for non-empty lists. */
export const QuireSources = /* @__PURE__ */ withRef(function QuireSources({ sources, title, defaultOpen = false, open, onOpenChange, onNavigate,
  className, ...rest }: QuireSourcesProps) {
  const text = useQuireKitMessages("sources");
  const caption = title ?? text.title;
  const [expanded, setExpanded] = useControllable(open, defaultOpen, onOpenChange);
  if (!sources.length) return null;
  return <section {...rest} className={cx("qk-sources", className)} aria-label={caption}>
    <QuireCollapsible open={expanded} onOpenChange={setExpanded} title={caption} variant="plain" triggerVariant="text"
      indicatorPlacement="inline" size="sm" trigger={<span className="qk-sources__trigger">
        <QuireIcon name="bookOpen" size={12} /><span>{caption}</span><span className="qk-sources__count">{sources.length}</span>
      </span>}>
      <div className="qk-sources__list" role="list">
        {sources.map((source, index) => <div key={source.id} role="listitem" className="qk-sources__item">
          <button type="button" className="qk-sources__link" disabled={source.unavailable}
            aria-label={source.unavailable ? text.unavailableSource(source.title) : text.navigateTo(source.title)}
            onClick={() => { if (!source.unavailable) onNavigate?.(destination(source)); }}>
            <span className="qk-sources__number" aria-hidden="true">{index + 1}</span>
            <span className="qk-sources__text">
              <span className="qk-sources__title" dir="auto">
                <span className="qk-sources__title-text">{source.title}</span>
                {!source.unavailable && <QuireIcon name="arrowUpRight" size={12} />}
              </span>
              {(source.label || source.unavailable) && <span className="qk-sources__origin" dir="auto">
                {source.unavailable ? text.unavailable : source.label}
              </span>}
              {source.description && <span className="qk-sources__description" dir="auto">{source.description}</span>}
            </span>
          </button>
        </div>)}
      </div>
    </QuireCollapsible>
  </section>;
});

/** @param props - Citation marker and source. @returns An inline trigger whose block preview is portalled after hydration. */
export const QuireInlineCitation = /* @__PURE__ */ withRef(function QuireInlineCitation({ label, source, onNavigate, className, ...rest }: QuireInlineCitationProps) {
  const text = useQuireKitMessages("sources");
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const available = source && !source.unavailable;
  return <sup {...rest} className={cx("qk-inline-citation", className)}>
    <QuirePopoverRoot open={open} onOpenChange={setOpen} placement="top" autoFocus={false}>
      <QuirePopoverTrigger asChild>
        <button type="button" className="qk-inline-citation__trigger"
          aria-label={text.citation(label, source?.title ?? text.unavailable)}>{label}</button>
      </QuirePopoverTrigger>
      {mounted && <QuirePopoverContent className="qk-inline-citation__card" border="subtle"
        showArrow={false} width="min(21rem, calc(100vw - 1rem))">
        <div className="qk-inline-citation__content">
          {available && source.label && <span className="qk-inline-citation__origin" dir="auto">{source.label}</span>}
          <QuirePopoverTitle className="qk-inline-citation__title" dir="auto">{available ? source.title : text.unavailable}</QuirePopoverTitle>
          {available && source.description && <QuirePopoverDescription className="qk-inline-citation__description" dir="auto">
            {source.description}
          </QuirePopoverDescription>}
          {available && source.quote && <blockquote className="qk-inline-citation__quote" dir="auto">{source.quote}</blockquote>}
          {available && <QuireButton size="xs" variant="text" color="primary" onClick={() => {
            setOpen(false);
            onNavigate?.(destination(source));
          }}>{text.navigate}</QuireButton>}
        </div>
      </QuirePopoverContent>}
    </QuirePopoverRoot>
  </sup>;
});
