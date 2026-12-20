import { Carousel, useCarousel, useCarouselContext, type UseCarouselProps } from "@ark-ui/react/carousel";
import { carouselSlideCount, type QuireKitCarouselItem } from "@quirekit/ui/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { inertAttribute } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { CardStage } from "./cards";
import { useCarouselEnvironment } from "./environment";
import type { QuireCarouselProps } from "./types";

/** @param props - One named slide with an SSR visibility estimate. @returns A measurable slide and its accessible content. */
function Slide(props: { index: number; label: string; visible: boolean; children: (visible: boolean) => ReactNode }) {
  const api = useCarouselContext();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(props.visible);
  useEffect(() => {
    const element = ref.current;
    if (!element?.parentElement) return;
    // Observe each mounted item so appended slides participate and focus never remains inside inert content.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      const next = entry.isIntersecting && entry.intersectionRatio >= 0.5;
      if (!next && element.contains(element.ownerDocument.activeElement)) {
        const carousel = element.closest('[data-scope="carousel"][data-part="root"]');
        carousel?.querySelector<HTMLElement>(
          '[data-part="indicator"][data-current], [data-part="next-trigger"]:not(:disabled), [data-part="prev-trigger"]:not(:disabled)'
        )?.focus({ preventScroll: true });
      }
      setVisible(next);
    }, { root: element.parentElement, threshold: [0, 0.5] });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div {...api.getItemProps({ index: props.index })} ref={ref} className="qk-carousel__item"
    aria-label={props.label} aria-hidden={!visible} inert={inertAttribute(!visible)} data-inview={visible ? "" : undefined}>
    {props.children(visible)}
  </div>;
}

/** @param props - Paged content and movement policy. @returns An Ark scroll-snap carousel. */
function SlideStage<Item extends QuireKitCarouselItem>(props: QuireCarouselProps<Item>) {
  const {
    items, label, page, defaultPage = 0, onPageChange, renderItem, renderPage, empty, dir, height,
    slidesPerPage = 1, slidesPerMove = 1, orientation = "horizontal", loop = true, draggable = true,
    arrows = true, dots = true, disabled = false, autoplay = false, effect, cardWidth, className, ...attrs
  } = props;
  const text = useQuireKitMessages("carousel");
  const { ref, bindings, direction, reduced, delay } = useCarouselEnvironment(attrs, dir, autoplay, disabled);
  const count = items.length;
  const perPage = Math.min(Math.max(1, count), carouselSlideCount(slidesPerPage));
  const perMove = carouselSlideCount(slidesPerMove);
  const vertical = orientation === "vertical";
  const previous = vertical ? "chevronUp" : direction === "rtl" ? "chevronRight" : "chevronLeft";
  const next = vertical ? "chevronDown" : direction === "rtl" ? "chevronLeft" : "chevronRight";

  const options: UseCarouselProps & { dir: "ltr" | "rtl" } = {
    dir: direction, slideCount: count, slidesPerPage: perPage, slidesPerMove: perMove,
    orientation, loop: loop && count > perPage, page: page === undefined ? undefined : Math.max(0, Math.floor(page || 0)),
    defaultPage: Math.max(0, Math.floor(defaultPage || 0)), spacing: "var(--qk-space-surface-compact)",
    allowMouseDrag: draggable && !disabled && !reduced, autoplay: delay && count > perPage ? { delay } : false,
    translations: { prevTrigger: text.previous, nextTrigger: text.next, indicator: text.page },
    onPageChange: details => onPageChange?.(details.page)
  };
  const api = useCarousel(options);
  const pageCount = api.pageSnapPoints.length;
  const priorCount = useRef(count);
  useEffect(() => {
    if (reduced) api.refresh();
    if (priorCount.current && !count && page !== undefined) onPageChange?.(0);
    priorCount.current = count;
  }, [api.page, count, reduced]);

  // Keep editor keys inside slide content. Only indicators own page navigation.
  const { onFocus, onBlur, style, ...viewport } = api.getItemGroupProps();
  const indicators = api.getIndicatorGroupProps();
  return <Carousel.RootProvider {...bindings} ref={ref} value={api} className={cx("qk-carousel", className)}
    aria-label={label} data-disabled={disabled ? "" : undefined}>
    <div {...viewport} className="qk-carousel__viewport" tabIndex={-1} style={{
      ...style, ...(api.isDragging && { scrollSnapType: "none" }),
      ...(vertical && { height: height ?? "20rem" }), ...(disabled && { overflow: "hidden" })
    }}>
      {items.map((item, index) => <Slide key={item.key} index={index} label={text.slide(item.label, index, count)}
        visible={index >= api.page * perMove && index < api.page * perMove + perPage}>
        {inView => renderItem ? renderItem({ item, index, inView }) : item.label}
      </Slide>)}
      {!count && <div className="qk-carousel__empty">{empty ?? text.empty}</div>}
    </div>
    {count > 0 && <div className="qk-carousel__footer">
      <span className="qk-carousel__progress qk-steady-value" data-widest={pageCount + " / " + pageCount}>
        {renderPage ? renderPage({ page: api.page, pageCount }) : (api.page + 1) + " / " + pageCount}
      </span>
      {dots && pageCount > 1 && <div {...indicators} role="group" aria-label={text.pages} className="qk-carousel__indicators"
        onKeyDown={disabled ? event => event.preventDefault() : indicators.onKeyDown}>
        {api.pageSnapPoints.map((_, index) => <button {...api.getIndicatorProps({ index })} key={index}
          className="qk-carousel__indicator" aria-current={index === api.page ? "true" : undefined} disabled={disabled}
          tabIndex={index === api.page && !disabled ? 0 : -1} onClick={() => api.scrollTo(index, reduced)}>
          <span aria-hidden="true" />
        </button>)}
      </div>}
      {(arrows || !dots) && <div {...api.getControlProps()}
        className={cx("qk-carousel__controls", !arrows && "qk-carousel__controls--keyboard")}>
        <QuireIconButton {...api.getPrevTriggerProps()} label={text.previous} disabled={disabled || !api.canScrollPrev || pageCount <= 1}
          color="neutral" variant="outline" size="sm" onClick={() => api.scrollPrev(reduced)}>
          <QuireIcon name={previous} size={16} />
        </QuireIconButton>
        <QuireIconButton {...api.getNextTriggerProps()} label={text.next} disabled={disabled || !api.canScrollNext || pageCount <= 1}
          color="neutral" variant="outline" size="sm" onClick={() => api.scrollNext(reduced)}>
          <QuireIcon name={next} size={16} />
        </QuireIconButton>
      </div>}
    </div>}
  </Carousel.RootProvider>;
}

/** @param props - Content items and navigation options. @returns The selected scrolling or centered-card presentation. */
export function QuireCarousel<Item extends QuireKitCarouselItem>(props: QuireCarouselProps<Item>) {
  return props.effect === "card" ? <CardStage {...props} /> : <SlideStage {...props} />;
}
