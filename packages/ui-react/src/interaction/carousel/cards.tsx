import { carouselCardPage, carouselCardStyle, type QuireKitCarouselItem } from "@quirekit/ui/shared";
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { inertAttribute } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import { useCarouselEnvironment } from "./environment";
import type { QuireCarouselProps } from "./types";

/** @param props - Items, card geometry and page model. @returns A centered card stack with accessible neighbors. */
export function CardStage<Item extends QuireKitCarouselItem>(props: QuireCarouselProps<Item>) {
  const {
    items, label, page: value, defaultPage = 0, onPageChange, renderItem, renderPage, empty, dir, cardWidth = "50%",
    loop = true, height, arrows = true, dots = true, disabled = false, autoplay = false, className,
    effect, slidesPerPage, slidesPerMove, orientation, draggable, ...attrs
  } = props;
  const text = useQuireKitMessages("carousel");
  const { ref, bindings, direction, reduced, delay } = useCarouselEnvironment(attrs, dir, autoplay, disabled);
  const rtl = direction === "rtl";
  const count = items.length;
  const [index, change] = useControllable(value, defaultPage, onPageChange);
  const page = Math.min(Math.max(0, Math.floor(index || 0)), Math.max(0, count - 1));
  const canPrev = !disabled && count > 1 && (loop || page > 0);
  const canNext = !disabled && count > 1 && (loop || page < count - 1);
  const priorCount = useRef(count);
  const refocus = useRef(false);

  useEffect(() => {
    const shrank = count < priorCount.current;
    priorCount.current = count;
    if (shrank && index !== page) change(page);
  }, [count, page, index, change]);
  useEffect(() => {
    if (!delay || !canNext) return;
    const timer = setInterval(() => change(carouselCardPage("next", page, count, loop)), delay);
    return () => clearInterval(timer);
  }, [delay, canNext, change, page, count, loop]);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    ref.current?.querySelector<HTMLElement>(".qk-carousel__indicator[data-current]")?.focus({ preventScroll: true });
  }, [page, ref]);

  /** @param destination - Logical movement or explicit item index. */
  function navigate(destination: number | "previous" | "next"): void {
    if (disabled || !count) return;
    const next = carouselCardPage(destination, page, count, loop);
    if (page !== next) change(next);
  }
  /** @param event - Keyboard input on the stage or the roving indicator group. */
  function keys(event: KeyboardEvent<HTMLDivElement>): void {
    if (disabled || event.defaultPrevented) return;
    if ((event.target as HTMLElement).closest("input,textarea,select,[contenteditable]")) return;
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    const next = event.key === forward ? "next" : event.key === backward ? "previous"
      : event.key === "Home" ? 0 : event.key === "End" ? count - 1 : null;
    if (next === null) return;
    event.preventDefault();
    refocus.current = event.currentTarget.classList.contains("qk-carousel__indicators")
      && carouselCardPage(next, page, count, loop) !== page;
    navigate(next);
  }

  return <section {...bindings} ref={ref} className={cx("qk-carousel", "qk-carousel--card", className)}
    role="region" aria-roledescription="carousel" aria-label={label} data-disabled={disabled ? "" : undefined}
    data-reduced-motion={reduced ? "" : undefined} dir={direction}>
    <div className="qk-carousel__stage" style={{ height, "--qk-carousel-card-width": cardWidth } as CSSProperties}
      data-fixed={height ? "" : undefined} tabIndex={!disabled && !arrows && !dots && count > 1 ? 0 : -1} onKeyDown={keys}>
      {items.map((item, index) => <div key={item.key} className="qk-carousel__card" role="group" aria-roledescription="slide"
        aria-label={text.slide(item.label, index, count)} aria-hidden={index !== page} data-current={index === page ? "" : undefined}
        style={carouselCardStyle(index, page, count, loop, rtl)} onClick={() => navigate(index)}>
        <div className="qk-carousel__card-body" inert={inertAttribute(index !== page)}>
          {renderItem ? renderItem({ item, index, inView: index === page }) : item.label}
        </div>
      </div>)}
      {!count && <div className="qk-carousel__empty">{empty ?? text.empty}</div>}
      {arrows && count > 1 && <>
        <QuireIconButton className="qk-carousel__nav qk-carousel__nav--previous" label={text.previous}
          disabled={!canPrev} variant="outline" size="lg" shape="circle" onClick={() => navigate("previous")}>
          <QuireIcon name={rtl ? "chevronRight" : "chevronLeft"} size={20} />
        </QuireIconButton>
        <QuireIconButton className="qk-carousel__nav qk-carousel__nav--next" label={text.next}
          disabled={!canNext} variant="outline" size="lg" shape="circle" onClick={() => navigate("next")}>
          <QuireIcon name={rtl ? "chevronLeft" : "chevronRight"} size={20} />
        </QuireIconButton>
      </>}
    </div>
    {count > 0 && <div className="qk-carousel__footer qk-carousel__footer--card">
      <span className="qk-carousel__progress qk-steady-value" data-widest={count + " / " + count}>
        {renderPage ? renderPage({ page, pageCount: count }) : (page + 1) + " / " + count}
      </span>
      {dots && count > 1 && <div role="group" aria-label={text.pages} className="qk-carousel__indicators" onKeyDown={keys}>
        {items.map((item, index) => <button key={item.key} type="button" className="qk-carousel__indicator" aria-label={text.page(index)}
          aria-current={index === page ? "true" : undefined} data-current={index === page ? "" : undefined} disabled={disabled}
          tabIndex={index === page && !disabled ? 0 : -1} onClick={() => navigate(index)}><span aria-hidden="true" /></button>)}
      </div>}
    </div>}
  </section>;
}
