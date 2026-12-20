import { carouselAutoplayDelay } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState, type HTMLAttributes } from "react";

/**
 * Resolve inherited direction and motion preferences outside the slide content.
 * @param attrs - Host events composed with playback pause.
 * @param dir - Explicit host direction, if supplied.
 * @param autoplay - Optional dwell time or shorthand.
 * @param disabled - Host navigation policy.
 * @returns Root bindings, effective delay and navigation direction.
 */
export function useCarouselEnvironment(attrs: HTMLAttributes<HTMLElement>, dir: "ltr" | "rtl" | undefined,
  autoplay: boolean | number, disabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [inherited, setInherited] = useState<"ltr" | "rtl">("ltr");
  const [reduced, setReduced] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (parent) setInherited(getComputedStyle(parent).direction === "rtl" ? "rtl" : "ltr");
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    /** React to a live operating-system motion change. */
    function update(): void { setReduced(preference.matches); }
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  const bindings: HTMLAttributes<HTMLElement> = {
    ...attrs,
    onPointerEnter: event => { setHovered(true); attrs.onPointerEnter?.(event); },
    onPointerLeave: event => { setHovered(false); attrs.onPointerLeave?.(event); },
    onFocus: event => { setFocused(true); attrs.onFocus?.(event); },
    onBlur: event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      attrs.onBlur?.(event);
    }
  };
  const delay = reduced || disabled || hovered || focused ? 0 : carouselAutoplayDelay(autoplay);
  return { ref, direction: dir ?? inherited, reduced, delay, bindings };
}
