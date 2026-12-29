import { ark } from "@ark-ui/react/factory";
import { Popover } from "@ark-ui/react/popover";
import { Drawer } from "@ark-ui/react/drawer";
import { useCallback, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { inertAttribute, withoutRef, withRef } from "../shared/react";
import { QuireDrawerRoot, QuireDrawerContent } from "../drawer/drawer";
import { QuirePopoverRoot, QuirePopoverContent } from "../popover/popover";
import { QuireButton, QuireIconButton } from "../button/button";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import { useBottomBounds } from "../shared/use-bottom-bounds";
import { useTask } from "./session";
import type { QuireTaskPanelProps, TaskEvents } from "./types";

/** @param props - Stable trigger identity across media query and exit transitions. @returns A single interactive child. */
export function TaskTrigger({ task, summary, trigger, id, menu }: {
  task: ReturnType<typeof useTask>; summary: string; trigger?: TaskEvents["trigger"]; id: string;
  /** Desktop bindings for an action trigger that stays mounted across breakpoint changes. */
  menu?: React.ComponentPropsWithRef<"button">;
}) {
  const { open, disabled, presentation } = task;
  const content = typeof trigger === "function" ? trigger({ open, disabled, presentation, summary }) : trigger;
  if (menu && !task.bottom) return <ark.button asChild {...menu}>{content}</ark.button>;
  // Track focus even in sheet mode. Resizing an already-focused button emits no new focus event.
  return <ark.button asChild type="button" ref={node => {
    task.trigger.current = node;
    // The trigger is the viewport owner and direct toolbar slot child. Menus own an independent anchor.
    if (!menu) task.target.current = node;
  }} disabled={disabled}
    onFocus={menu?.onFocus} onBlur={menu?.onBlur}
    aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={event => {
      if (event.defaultPrevented || disabled) return;
      task.keyboard.current = event.detail === 0;
      if (open) task.requestClose("trigger");
      else task.requestOpen();
    }}>{content ?? <QuireButton variant="soft">{summary}</QuireButton>}</ark.button>;
}

/** @param props - Panel presentation, slots and session. @returns One stable launch site and one active panel. */
export function TaskSurface({ task, trigger, title, description, width, maxHeight, placement, portalTarget, anchorEl,
  finalFocusEl, onContentElementChange, canGoBack, onBack, children, footer, summary, picker, search, noTrigger,
  extra, customHeader, dismissAction }: QuireTaskPanelProps & {
    task: ReturnType<typeof useTask>; description?: string | undefined; summary?: string;
    picker?: "choice" | "preset"; search?: ReactNode; noTrigger?: boolean; extra?: ReactNode; customHeader?: ReactNode;
    /** An immediate command list has one exit in the header and no commit row. */
    dismissAction?: ReactNode;
  }) {
  const id = useId();
  const labels = useQuireKitMessages("actionMenu");
  const label = useQuireKitMessages("choicePicker");
  const presets = useQuireKitMessages("presetPicker");
  const { busy, open, bottom, requestClose } = task;
  const bounds = useBottomBounds(task.target, bottom && open, maxHeight);
  const header = useRef<HTMLElement>(null);
  const panel = () => header.current?.closest<HTMLElement>('[role="dialog"]') ?? header.current?.parentElement ?? null;
  const reference = () => anchorEl?.() ?? task.trigger.current;
  const initialFocusEl = () => task.keyboard.current && search ? panel()?.querySelector<HTMLInputElement>('input[type="search"]') ?? panel() : panel();
  const final = () => {
    const doc = reference()?.ownerDocument;
    const active = doc?.activeElement;
    if (active && active !== doc?.body && active !== task.trigger.current && !panel()?.contains(active)) return active as HTMLElement;
    return finalFocusEl?.() ?? reference();
  };
  // Ark can mount the portal after the initiating render. Observe the physical panel until exit finishes.
  const listener = useRef(onContentElementChange);
  useLayoutEffect(() => { listener.current = onContentElementChange; });
  const capture = useCallback((element: HTMLElement | null) => {
    header.current = element;
    listener.current?.(element?.closest<HTMLElement>('[role="dialog"]') ?? element?.parentElement ?? null);
  }, []);
  const Title = bottom ? Drawer.Title : Popover.Title;
  const Description = bottom ? Drawer.Description : Popover.Description;
  const prefix = picker ? "qk-" + picker + "-picker" : "qk-task-panel";
  const close = dismissAction ?? <QuireIconButton inline className="qk-panel-close" label={picker === "preset" ? presets.close : picker ? label.close : labels.close}
    disabled={busy}
    onClick={() => requestClose("close-trigger")}><QuireIcon name="close" /></QuireIconButton>;
  const heading = <span className="qk-drawer__heading"><Title className="qk-drawer__title">{title}</Title>
    {description && <Description className="qk-drawer__description">{description}</Description>}</span>;
  const head = <header ref={capture} className={dismissAction ? "qk-drawer__header qk-drawer__header--bottom qk-task__header"
    : cx(prefix + "__header", !picker && bottom && "qk-task-panel__header--bottom")}>
    {customHeader ?? <>{canGoBack && <QuireIconButton variant="text" disabled={busy} className="qk-panel-back" label={labels.back} onClick={onBack}>
        <QuireIcon name="chevronLeft" size={20} />
      </QuireIconButton>}
      {picker === "choice" ? <div className="qk-choice-picker__heading">{heading}{close}</div> : <>{heading}{close}</>}
      {search}</>}
  </header>;
  const surface = picker ? cx("qk-task__surface", !bottom && "qk-choice-picker__surface qk-choice-picker__surface--desktop",
    prefix + "__surface", prefix + "__surface--" + task.presentation) : cx("qk-task-panel", bottom && "qk-task__surface");
  const target = portalTarget ?? (bottom ? task.target.current?.ownerDocument.body : undefined);
  return <>
    {noTrigger
      ? <span ref={node => { task.target.current = node; }} className="qk-layout-contents">{extra}</span>
      : <><TaskTrigger task={task} summary={summary || title} trigger={trigger} id={id} />{extra}</>}
    {bottom ? <QuireDrawerRoot open={open} side="bottom" dragEnabled={false} restoreFocus={task.restore}
      initialFocusEl={initialFocusEl} finalFocusEl={final} onCloseRequest={request => {
        request.preventDefault();
        requestClose(request.reason);
      }} onExitComplete={task.completeExit}>
      <QuireDrawerContent title={title} className={surface} header={head} footer={footer} style={bounds}
        contentInert={!open} {...(target && { portalTarget: target })}>
        <div id={id} aria-busy={busy || undefined}>{children}</div>
      </QuireDrawerContent>
    </QuireDrawerRoot> : <QuirePopoverRoot open={open} modal={!picker} hideWhenDetached={!!picker} placement={placement ?? "bottom-start"} restoreFocus={task.restore}
      ids={{ content: id }} initialFocusEl={initialFocusEl} finalFocusEl={final} onExitComplete={task.completeExit}
      positioning={{ getAnchorElement: reference }}
      onEscapeKeyDown={event => { event.preventDefault(); if (!event.isComposing && event.keyCode !== 229) requestClose("escape"); }}
      onInteractOutside={event => {
        event.preventDefault();
        if (!task.trigger.current?.contains(event.target as Node)) requestClose("outside");
      }}>
      {/* Picker widths come from their recipes. An inline "auto" collapses the gallery to a single column. */}
      <QuirePopoverContent {...(!picker || width !== undefined ? { width: width ?? 352 } : {})} padding="none" showArrow={false}
        className={surface} inert={inertAttribute(!open)} aria-hidden={!open || undefined} aria-label={title} aria-busy={busy || undefined} {...(target && { portalTarget: target })}>
        {head}<div className={picker ? "qk-choice-picker__body" : "qk-task-panel__body"}>{children}</div>
        {footer && <footer className={picker ? "qk-choice-picker__footer" : "qk-task-panel__footer"}>{footer}</footer>}
      </QuirePopoverContent>
    </QuirePopoverRoot>}
  </>;
}

/** @param props - Host controls and uncommitted task. @returns Adaptive task panel. */
export const QuireTaskPanel = /* @__PURE__ */ withRef(function QuireTaskPanel(props: QuireTaskPanelProps) {
  const task = useTask(props);
  return <TaskSurface {...withoutRef(props)} task={task} noTrigger={!props.trigger} />;
});
