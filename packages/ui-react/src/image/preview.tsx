import { Dialog } from "@ark-ui/react/dialog";
import { EnvironmentProvider } from "@ark-ui/react/environment";
import { createImageTransform, initialImageTransform, createMaskDismiss, previewColors, resolveToolbarLayout } from "@quirekit/ui/shared";
import { Fragment, useLayoutEffect, useMemo, useReducer, useRef, type CSSProperties } from "react";
import { useQuireKitMessages } from "../providers/context";
import { QuireButton, QuireIconButton } from "../button/button";
import { QuireIcon } from "../providers/icon";
import { ModalNotices } from "../feedback/notices";
import { ThemePortal } from "../providers/portal";
import { useModalOwner } from "../providers/modal";
import { useControllable } from "../shared/state";
import { Stage } from "./stage";
import type { QuireImagePreviewProps } from "./types";

/** @param props - Optional launcher, resource list and control policies. @returns A focus-isolated full-screen gallery. */
export function QuireImagePreview({ items, open, defaultOpen = false, index, defaultIndex = 0, onOpenChange, onIndexChange,
  children, portalTarget, loop, scheme = "dark", actions, toolbar, renderToolbarItem, finalFocusEl, thumbnails = true,
  navigation = true, caption = true, closeOnMaskClick = true, maskColor = "#000", maskOpacity = .8, maskBlur = 0 }: QuireImagePreviewProps) {
  const [show, change] = useControllable(open, defaultOpen, onOpenChange);
  const [selected, select] = useControllable(index, defaultIndex, onIndexChange);
  const owner = useModalOwner();
  const visible = show && owner.ready;
  const labels = useQuireKitMessages("imagePreview");
  const close = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement>(null);
  const strip = useRef<HTMLElement>(null);
  const count = items.length;
  const clamp = (position: number) => Math.max(0, Math.min(count - 1, Math.trunc(position) || 0));
  const current = clamp(selected);
  const item = items[current];
  const [, render] = useReducer(n => n + 1, 0);
  const api = useMemo(() => createImageTransform(initialImageTransform(), render), [item?.id, item?.src, visible]);
  const { scale, ready } = api.state;
  const layout = resolveToolbarLayout(toolbar, !!actions, !!renderToolbarItem);
  const mask = useMemo(() => createMaskDismiss(() => closeOnMaskClick, () => change(false)), [closeOnMaskClick, change]);
  const scope = { item, index: current };
  const doc = portalTarget?.ownerDocument;
  const palette = { "--qk-preview-mask-color": maskColor,
    "--qk-preview-mask-opacity": Number.isFinite(maskOpacity) ? Math.min(1, Math.max(0, maskOpacity)) : .8,
    "--qk-preview-mask-blur": (Number.isFinite(maskBlur) ? Math.max(0, maskBlur) : 0) + "px" } as CSSProperties;
  /** @param delta - Relative image movement. */
  function navigate(delta: number) {
    if (count < 2) return;
    const next = loop ? (current + delta + count) % count : clamp(current + delta);
    if (current !== next) select(next);
  }
  useLayoutEffect(() => {
    if (!visible) return;
    strip.current?.querySelector("[aria-current=true]")?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
    const page = close.current?.ownerDocument;
    if (page?.activeElement === page?.body) close.current?.focus({ preventScroll: true });
  }, [current, visible]);
  const buttons = {
    zoomOut: ["zoomOut", () => api.zoomBy(.8), !ready || scale <= api.minimum() + .001],
    zoomIn: ["zoomIn", () => api.zoomBy(1.25), !ready || scale >= 8],
    fit: ["scan", api.fit, !ready],
    rotateLeft: ["rotateCcw", () => api.rotate(-1), !ready],
    rotateRight: ["rotateCw", () => api.rotate(), !ready],
    previous: ["chevronLeft", () => navigate(-1), count < 2 || !loop && current === 0],
    next: ["chevronRight", () => navigate(1), count < 2 || !loop && current === count - 1]
  } as const;
  /** @param name - Control identity. @param className - Optional overlay placement. @returns A localized action. */
  function action(name: keyof typeof buttons, className?: string) {
    const [icon, run, disabled] = buttons[name];
    return <QuireIconButton label={labels[name]} title={labels[name]} variant="text" size="md" disabled={disabled}
      className={className} onClick={run}><QuireIcon name={icon} size={20} /></QuireIconButton>;
  }
  const counter = <span className="qk-image-preview__count qk-steady-value" data-widest={labels.position(count, count)} role="status" aria-live="polite" aria-label={labels.current}>
    {labels.position(count ? current + 1 : 0, count)}</span>;
  const keys: Record<string, () => void> = {
    ArrowLeft: () => navigate(-1), ArrowRight: () => navigate(1), "+": () => api.zoomBy(1.25), "=": () => api.zoomBy(1.25),
    "-": () => api.zoomBy(.8), "0": api.fit, "1": api.actual, r: () => api.rotate(), R: () => api.rotate()
  };
  const launcher = children?.({ index: current, open: (index = current) => {
    if (!owner.ready) return;
    opener.current = (doc ?? document).activeElement as HTMLElement | null;
    select(clamp(index));
    change(true);
  } });
  if (!visible) return <>{launcher}</>;
  return <>{launcher}<EnvironmentProvider value={doc}>
    <Dialog.Root open initialFocusEl={() => close.current} finalFocusEl={finalFocusEl ?? (() => opener.current)}
      restoreFocus={owner.open} closeOnInteractOutside={false} onOpenChange={event => change(event.open)}>
      <ThemePortal {...(portalTarget && { portalTarget })}>
        <div className="qk-layout-contents" style={previewColors[scheme]}>
          <Dialog.Content className="qk-image-preview" data-qk-scheme={scheme} style={palette}
            onPointerDownCapture={e => mask.down(e.nativeEvent)} onPointerMoveCapture={e => mask.move(e.nativeEvent)}
            onPointerUpCapture={e => mask.up(e.nativeEvent)} onPointerCancelCapture={e => mask.cancel(e.nativeEvent)}
            onKeyDown={event => {
              if (event.altKey || event.ctrlKey || event.metaKey ||
                (event.target as HTMLElement).closest("input,textarea,select,[contenteditable=true],[data-preview-thumbnails]")) return;
              const run = keys[event.key];
              if (run) { event.preventDefault(); event.stopPropagation(); run(); }
            }}>
            <div className="qk-image-preview__mask" aria-hidden="true" />
            <header className="qk-image-preview__header">
              <div className="qk-image-preview__heading">
                <Dialog.Title className={item?.title?.trim() ? "qk-image-preview__title" : "sr-only"}>{item?.title?.trim() || labels.title}</Dialog.Title>
                {!!count && !layout.includes("counter") && counter}
              </div>
              <Dialog.CloseTrigger asChild><QuireIconButton ref={close} label={labels.close} title={labels.close + " (Esc)"}
                className="qk-image-preview__close" inline><QuireIcon name="close" size={20} /></QuireIconButton></Dialog.CloseTrigger>
            </header>
            <div className="qk-image-preview__body" data-navigation={navigation && count > 1}>
              {item ? <Stage key={JSON.stringify([item.id, item.src])} item={item} api={api} navigate={navigate} />
                : <div className="qk-image-preview__status" role="status">{labels.empty}</div>}
              {navigation && count > 1 && <>{action("previous", "qk-image-preview__previous")}{action("next", "qk-image-preview__next")}</>}
            </div>
            <footer className="qk-image-preview__footer">
              {caption && item?.description && <Dialog.Description className="qk-image-preview__caption">{item.description}</Dialog.Description>}
              {(!!layout.length || toolbar === false && actions) && <div className="qk-image-preview__tools" role="group" aria-label={labels.toolbar}>
                {toolbar === false ? actions?.(scope) : layout.map((part, i) => <Fragment key={i}>
                  {typeof part !== "string" ? renderToolbarItem?.({ ...scope, count, ready, scale, slot: part.slot })
                    : part === "actions" ? actions?.(scope)
                    : part === "separator" ? <span className="qk-image-preview__divider" aria-hidden="true" />
                    : part === "counter" ? counter
                    : part === "scale" ? <QuireButton variant="text" size="md" className="qk-image-preview__scale" disabled={!ready}
                      aria-label={labels.fit} onClick={api.fit}><span className="qk-steady-value" data-widest="100%">{ready ? Math.round(scale * 100) + "%" : "—"}</span></QuireButton> : action(part)}
                </Fragment>)}
              </div>}
              {thumbnails && count > 1 && <nav className="qk-image-preview__thumbnails" ref={strip} aria-label={labels.thumbnails} data-preview-thumbnails="">
                {items.map((entry, i) => <button key={entry.id} type="button" className="qk-image-preview__thumbnail" data-index={i}
                  tabIndex={current === i ? 0 : -1} aria-current={current === i || undefined} aria-label={labels.thumbnail(i + 1, entry.title || entry.alt)}
                  onClick={() => select(i)} onKeyDown={e => {
                    const next = ({ ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: count - 1 } as Record<string, number>)[e.key];
                    if (next === undefined) return;
                    e.preventDefault();
                    select(clamp(next));
                    strip.current?.querySelector<HTMLButtonElement>('[data-index="' + clamp(next) + '"]')?.focus();
                  }}><img src={entry.thumbnail || entry.src} alt="" loading="lazy" draggable={false} style={{ backgroundColor: entry.background }} /></button>)}
              </nav>}
            </footer>
            <ModalNotices />
          </Dialog.Content>
        </div>
      </ThemePortal>
    </Dialog.Root>
  </EnvironmentProvider></>;
}
