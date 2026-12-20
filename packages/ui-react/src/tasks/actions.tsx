import { contextMenuKeyboardPoint, groupActionMenu, indexActionMenu, isContextMenuKey, resolveActionMenuLevel } from "@quirekit/ui/shared";
import { useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef } from "react";
import { withoutRef, withRef } from "../shared/react";
import { QuireButton } from "../button/button";
import { QuireMenu, QuireMenuGroup, QuireMenuItem, QuireMenuSubmenu } from "../menu";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { QuireActionDirectory } from "./directory";
import { TaskSurface, TaskTrigger } from "./panel";
import { useTask } from "./session";
import type { QuireActionDirectoryProps, QuireActionMenuProps } from "./types";

/** @param props - Complete tree or direct child level. @returns Desktop menu with real submenu relationships. */
function Rows({ actions, busy, renderIcon, onActivate }: QuireActionDirectoryProps) {
  const text = useQuireKitMessages("actionMenu");
  const inset = !!renderIcon || actions.some(action => action.icon);
  if (!actions.length) return <p className="qk-action-sheet__empty">{text.empty}</p>;
  return groupActionMenu(actions).map((group, i) => <QuireMenuGroup key={i} label={group.label}>
    {group.actions.map(entry => {
      const leading = renderIcon?.(entry) ?? (entry.icon && <QuireIcon name={entry.icon} />);
      const tone = entry.danger ? "danger" : "neutral";
      const copy = <span className="qk-action-menu__copy"><span>{entry.label}</span>
        {entry.description && <span className="qk-action-menu__description">{entry.description}</span>}</span>;
      return entry.kind === "branch" && !entry.disabled
        ? <QuireMenuSubmenu key={entry.value} trigger={copy} {...{ inset, leading, tone }}
          triggerClass="qk-action-menu__item" contentClass="qk-action-menu__surface">
          <Rows actions={entry.children} busy={busy} renderIcon={renderIcon} {...(onActivate && { onActivate })} />
        </QuireMenuSubmenu>
        : <QuireMenuItem key={entry.value} value={entry.value} {...{ inset, leading, tone }} disabled={entry.disabled}
          aria-disabled={busy || entry.disabled || undefined} className="qk-action-menu__item" closeOnSelect={false}
          onSelect={() => { if (!busy) onActivate?.(entry.value); }}>{copy}</QuireMenuItem>;
    })}
  </QuireMenuGroup>);
}

/**
 * Keep the DOM node and keyboard focus when the closed trigger changes presentation.
 * @param props - Menu trigger bindings or the active bottom sheet session.
 * @returns The same button with only the active presentation's event handlers.
 */
const ActionTrigger = /* @__PURE__ */ withRef(function ActionTrigger({ task, panelId, children, ...menu }: ComponentPropsWithRef<"button"> & {
  task: ReturnType<typeof useTask>; panelId: string;
}) {
  return <TaskTrigger task={task} id={panelId} summary="" trigger={children} menu={menu} />;
});

/** @param props - Desktop menu and adaptive action directory. @returns A common command execution session. */
export const QuireActionMenu = /* @__PURE__ */ withRef(function QuireActionMenu(props: QuireActionMenuProps) {
  const { title, description, actions, trigger, context, contextLabel, renderIcon, layout, searchable, disabled = false } = props;
  const task = useTask(props);
  const { controller, open, bottom, busy } = task;
  const text = useQuireKitMessages("actionMenu");
  const [path, move] = useState<readonly string[]>([]);
  const [query, search] = useState("");
  const [failed, fail] = useState(false);
  const [updated, flag] = useState(false);
  const [point, anchor] = useState<{ x: number; y: number }>();
  const id = useId();
  const opener = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const memory = useRef(new Map<string, { query: string; scroll: number; key: string }>());
  const index = indexActionMenu(actions);
  const level = resolveActionMenuLevel(actions, path);
  const status = busy ? text.busy : failed ? props.errorText ?? text.error : updated ? text.directoryUpdated : undefined;
  useLayoutEffect(() => {
    if (open) return;
    fail(false);
    flag(false);
    move([]);
    search("");
    memory.current.clear();
    if (point) {
      const region = opener.current;
      const doc = region?.ownerDocument;
      anchor(undefined);
      doc?.defaultView?.requestAnimationFrame(() => {
        if (doc.activeElement === doc.body) (props.finalFocusEl?.() ?? region)?.focus({ preventScroll: true });
      });
    }
  }, [open]);
  useLayoutEffect(() => {
    if (level.path.length !== path.length) { move(level.path); flag(true); }
  }, [level.path.length, path]);
  useLayoutEffect(() => {
    if (!open || !bottom) return;
    const saved = memory.current.get(JSON.stringify(path));
    const owner = body.current;
    const viewport = owner?.closest(".qk-drawer__body");
    if (viewport) viewport.scrollTop = saved?.scroll ?? 0;
    const buttons = owner?.querySelectorAll<HTMLButtonElement>("[data-action-value]:not(:disabled)");
    const button = Array.from(buttons ?? []).find(node => node.dataset.actionValue === saved?.key) ?? buttons?.[0];
    button?.focus({ preventScroll: true });
  }, [open, bottom, path]);
  /** @param next - Live ancestor identities. */
  function visit(next: readonly string[]) {
    move(next);
    search(memory.current.get(JSON.stringify(next))?.query ?? "");
    fail(false);
    flag(false);
  }
  /** @param value - Enabled action, verified against current ancestry before submission. */
  async function activate(value: string) {
    const location = index.get(value);
    if (!open || busy || !location || location.disabled) return;
    if (location.action.kind === "branch") {
      memory.current.set(JSON.stringify(path), { key: value, query, scroll: body.current?.closest(".qk-drawer__body")?.scrollTop ?? 0 });
      visit([...location.path, value]);
      return;
    }
    const context = controller.startSubmission();
    if (!context) return;
    fail(false);
    const request = Object.freeze({ ...context, value, path: Object.freeze([...location.path]) });
    try {
      await props.execute?.(request);
      if (!controller.isCurrent(request, "submission")) return;
      controller.finishSubmission(request);
      props.onAction?.({ value, path: request.path, sessionId: request.sessionId });
      if (controller.snapshot().sessionId === request.sessionId) task.requestClose("action");
    } catch (error) {
      if (!controller.isCurrent(request, "submission")) return;
      controller.finishSubmission(request);
      if (error instanceof Error && error.name === "AbortError") return;
      fail(true);
      props.onError?.({ error, request });
    }
  }
  const region = context && <div ref={opener} role="group" aria-label={contextLabel ?? title} tabIndex={disabled ? -1 : 0}
    className="qk-menu__context-trigger" aria-haspopup={bottom ? "dialog" : "menu"} aria-expanded={open} aria-controls={open ? id : undefined}
    onContextMenu={event => {
      if (disabled) return;
      event.preventDefault();
      anchor({ x: event.clientX, y: event.clientY });
      task.requestOpen();
    }} onKeyDown={event => {
      if (!disabled && isContextMenuKey(event.nativeEvent)) {
        event.preventDefault();
        anchor(contextMenuKeyboardPoint(event.currentTarget.getBoundingClientRect()));
        task.requestOpen();
      }
    }}>{context}</div>;
  const entry = typeof trigger === "function" ? trigger({ open, disabled, summary: title, presentation: task.presentation }) : trigger;
  const sheet = bottom && <TaskSurface {...withoutRef(props)} task={task} title={level.branch?.label ?? title} description={description}
    noTrigger canGoBack={!!path.length} onBack={() => visit(path.slice(0, -1))}
    finalFocusEl={() => props.finalFocusEl?.() ?? (point ? opener.current : task.trigger.current)}
    dismissAction={<QuireButton variant="soft" className="qk-action-sheet__cancel" aria-disabled={busy || undefined}
      onClick={() => { if (!busy) task.requestClose("cancel"); }}>{text.cancel}</QuireButton>}
    footer={status && <div className="qk-action-sheet__footer qk-task__footer">
      <p className={"qk-task__feedback " + (failed ? "qk-action-sheet__error" : "qk-action-sheet__status")}
        role={failed ? "alert" : "status"}>{status}</p>
    </div>}>
    <div id={id} className="qk-action-sheet" ref={body} aria-busy={busy || undefined}>
      <QuireActionDirectory actions={level.actions} {...{ layout, searchable, busy, renderIcon, query }}
        onQueryChange={search} onActivate={activate} />
    </div>
  </TaskSurface>;
  return <span ref={node => { task.target.current = node; }} style={{ display: "contents" }}>
    <QuireMenu ariaLabel={title} aria-labelledby={id} open={open && !bottom} initialFocus="menu" className="qk-action-menu__surface" aria-busy={busy || undefined}
      trigger={<ActionTrigger task={task} panelId={id}>{entry ?? <QuireButton variant="soft" disabled={disabled}>{title}</QuireButton>}</ActionTrigger>}
      {...(point && !bottom && { anchorPoint: point })}
      closeOnSelect={false} onExitComplete={task.completeExit}
      onOpenChange={value => value ? task.requestOpen() : task.requestClose("trigger")}
      onEscapeKeyDown={event => { event.preventDefault(); task.requestClose("escape"); }}
      onInteractOutside={event => { event.preventDefault(); task.requestClose("outside"); }}>
      <header className="qk-action-menu__header"><h2 id={id} className="qk-action-menu__title">{title}</h2>
        {description && <p className="qk-action-menu__description">{description}</p>}</header>
      <Rows actions={actions} busy={busy} renderIcon={renderIcon} onActivate={activate} />
      {status && <p role={failed ? "alert" : "status"} className="qk-action-menu__feedback">{status}</p>}
    </QuireMenu>{region}{sheet}
  </span>;
});
