import { commandListBackKey, commandListMenu, commandListName, commandListRows, openCommandListBranch, resolveQuireKitCommandListFocus,
  type QuireKitCommandListBranch } from "@quirekit/ui/shared";
import { Fragment, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { withRef } from "../shared/react";
import { QuireMenu } from "../menu";
import { Disclosure } from "../menu/rows";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import type { QuireCommandListProps } from "./types";

const moves = { ArrowUp: "previous", ArrowDown: "next", Home: "home", End: "end" } as const;

/** @param props - Linear actions and optional input that keeps physical focus. @returns Roving or virtual focus menu. */
export const QuireCommandList = /* @__PURE__ */ withRef(function QuireCommandList({ items: list, label, ref, focusOwner, surfaceClass, onSelect, renderLeading, renderTrailing }: QuireCommandListProps) {
  const id = "qk-command-list-" + useId();
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const text = useQuireKitMessages("actionMenu");
  const [index, set] = useState(0);
  const [branch, show] = useState<QuireKitCommandListBranch>();
  const focusing = useRef(false);
  const items = useMemo(() => commandListRows(list, branch, text.back), [list, branch, text.back]);
  const menu = branch?.anchor && list.find(item => item.key === branch.key && item.children);
  const checked = items.findIndex(item => item.checked && !item.disabled);
  const first = Math.max(0, items.findIndex(item => !item.disabled));
  const active = items[index] && !items[index].disabled ? index : first;
  useLayoutEffect(() => { set(checked < 0 ? active : checked); }, [items, checked]);
  useLayoutEffect(() => {
    if (!focusing.current) return;
    focusing.current = false;
    buttons.current.get(checked < 0 ? active : checked)?.focus({ preventScroll: true });
  }, [items]);
  const current = items[active] && !items[active].disabled ? id + "-" + active : undefined;
  useLayoutEffect(() => {
    if (!focusOwner) return;
    const original = new Map<string, string | null>();
    const attrs = { "aria-controls": id, "aria-activedescendant": current, "aria-haspopup": "menu", "aria-expanded": "true" };
    for (const [key, value] of Object.entries(attrs)) {
      original.set(key, focusOwner.getAttribute(key));
      if (value === undefined) focusOwner.removeAttribute(key);
      else focusOwner.setAttribute(key, value);
    }
    return () => {
      for (const [key, value] of Object.entries(attrs)) {
        if (focusOwner.getAttribute(key) !== (value ?? null)) continue;
        const previous = original.get(key);
        if (previous == null) focusOwner.removeAttribute(key);
        else focusOwner.setAttribute(key, previous);
      }
    };
  }, [focusOwner, current, id]);
  /** @param i - Row activated by mouse, keyboard or host. */
  function activate(i: number) {
    const item = items[i];
    if (!item || item.disabled) return;
    set(i);
    if (item.key === commandListBackKey) turn(undefined);
    else if (item.children) open(i);
    else onSelect?.(item.key);
  }
  /** @param i - Row whose options open beside it or in place of the list. */
  function open(i: number) {
    const button = buttons.current.get(i)!;
    const next = openCommandListBranch(items[i]!.key, button);
    if (!next.anchor) { turn(next); return; }
    // The menu returns focus to this row when it closes.
    if (!focusOwner) button.focus({ preventScroll: true });
    show(next);
  }
  /** @param next - Page of options to show, or undefined for the list. */
  function turn(next: QuireKitCommandListBranch | undefined) {
    set(next ? 0 : Math.max(0, list.findIndex(item => item.key === branch?.key)));
    focusing.current = !focusOwner;
    show(next);
  }
  /** @param event - Native key event. @param start - Physical focus index if any. @returns Whether the command menu owned this key. */
  function handle(event: KeyboardEvent, start?: number) {
    if (!current || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
      event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    const move = moves[event.key as keyof typeof moves];
    if (!move) {
      if (start !== undefined && (event.key === "ArrowRight" ? items[start]?.children && !items[start]?.disabled : event.key === "ArrowLeft" && branch)) {
        event.preventDefault();
        event.stopPropagation();
        if (event.key === "ArrowRight") open(start);
        else turn(undefined);
        return true;
      }
      if (event.key !== "Enter" || start !== undefined) return false;
      event.preventDefault();
      activate(active);
      return true;
    }
    event.preventDefault();
    const next = resolveQuireKitCommandListFocus(items, start ?? active, move);
    set(next);
    const button = buttons.current.get(next);
    if (focusOwner) button?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    else button?.focus();
    return true;
  }
  useImperativeHandle(ref, () => ({ handleKeydown: handle }));
  return <div id={id} role="menu" aria-label={label} className={cx("qk-menu qk-command-list", surfaceClass)}>
    {items.map((item, i) => <Fragment key={item.key}>
      {item.group && item.group !== items[i - 1]?.group && <div className="qk-menu__group-label" role="presentation">{item.group}</div>}
      <button id={id + "-" + i} type="button" ref={node => { if (node) buttons.current.set(i, node); else buttons.current.delete(i); }}
        className="qk-menu__item qk-command-list__item" role={item.checked === undefined ? "menuitem" : "menuitemradio"}
        aria-checked={item.checked} aria-label={commandListName(item)} aria-haspopup={item.children && "menu"}
        aria-expanded={item.children && branch?.key === item.key} aria-describedby={item.description ? id + "-desc-" + i : undefined}
        data-state={item.checked ? "checked" : undefined} data-disabled={item.disabled ? "" : undefined} disabled={item.disabled}
        data-highlighted={focusOwner && !item.disabled && i === active ? "" : undefined} data-virtual-focus={focusOwner ? "" : undefined}
        data-command-key={item.key} data-separator-before={item.separatorBefore || undefined} tabIndex={!focusOwner && i === active ? 0 : -1}
        onFocus={() => set(i)} onPointerMove={() => { if (focusOwner && !item.disabled) set(i); }}
        onPointerDown={event => event.preventDefault()} onKeyDown={event => handle(event.nativeEvent, i)} onClick={() => activate(i)}>
        <span className="qk-menu__indicator" aria-hidden="true">{item.key === commandListBackKey ? <Disclosure />
          : renderLeading?.({ item, index: i }) ?? (item.checked ? "✓" : "")}</span>
        <span className="qk-menu__label">{item.label}</span>
        {item.description && <span id={id + "-desc-" + i} data-disabled={item.disabled || undefined} className="qk-command-list__description">{item.description}</span>}
        {item.children ? <span className="qk-menu__trailing qk-command-list__value" aria-hidden={item.value ? undefined : true}>
          {item.value}<Disclosure /></span> : renderTrailing && <span className="qk-menu__trailing" aria-hidden="true">{renderTrailing({ item, index: i })}</span>}
      </button>
    </Fragment>)}
    {menu && <QuireMenu open items={commandListMenu(menu)} ariaLabel={menu.accessibleLabel ?? menu.label} anchorPoint={branch!.anchor!.point}
      placement={branch!.anchor!.placement} width="auto" minWidth={160} onOpenChange={next => { if (!next) show(undefined); }}
      onSelect={key => { show(undefined); onSelect?.(key); }} onKeyDown={event => {
        if (event.key !== (branch!.anchor!.placement === "left-start" ? "ArrowRight" : "ArrowLeft")) return;
        event.preventDefault();
        event.stopPropagation();
        show(undefined);
      }} />}
  </div>;
});
