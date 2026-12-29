import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { toolbarMenuEvent, toolbarMenuRows, type QuireKitToolbarEntry } from "@quirekit/ui/shared";
import { QuireMenu } from "../../menu";
import type { QuireMenuProps } from "../../menu/types";
import { QuirePopoverAnchor, QuirePopoverRoot } from "../../popover/popover";
import { cx } from "../../shared/classes";
import { ControlPanel } from "./panel";
import type { ToolbarConfig } from "../types";

/** Inputs of a menu made of toolbar controls. */
interface ControlMenuProps extends Omit<QuireMenuProps, "items" | "trigger" | "open" | "onOpenChange" | "onSelect" | "children"> {
  /** Accessible name of the menu. */
  readonly label: string;
  /** Controls in display order. */
  readonly items: readonly QuireKitToolbarEntry[];
  /** Ancestry of the controls. */
  readonly path?: readonly string[];
  /** Whether the menu is open. */
  readonly open: boolean;
  /** Requested menu visibility. */
  readonly onOpenChange: (open: boolean) => void;
  /** The menu or a panel opened from it became visible, or both are closed. */
  readonly onActiveChange?: (active: boolean) => void;
  /** Whether a choice leaves the menu open. */
  readonly keepOpen?: boolean;
  /** The button that opens the menu. */
  readonly trigger: ReactElement;
  /** Renderers and receivers of the toolbar. */
  readonly config: ToolbarConfig;
}

/** @param props - Controls and their trigger. @returns A menu whose rows are controls; one with a panel opens it here, below the trigger. */
export function ControlMenu({ label, items, path, open, onOpenChange, onActiveChange, keepOpen = false, trigger, config, ...menu }: ControlMenuProps) {
  const anchor = useRef<HTMLDivElement>(null);
  const hasContent = !!config.renderContent;
  const rows = useMemo(() => toolbarMenuRows(items, { ...(path && { path }), keepOpen, hasContent }), [items, path?.join("/"), keepOpen, hasContent]);
  // The key outlives the panel so that closing keeps its exit transition. Opening the menu again removes it,
  // because the next panel shares its element id and outside-click detection must not find the old one.
  const [key, choose] = useState<string>();
  const [shown, show] = useState(false);
  const panel = key === undefined ? undefined : rows.routes.get(key);
  const panelOpen = shown && !!panel;
  const active = open || panelOpen;
  const reported = useRef(active);
  useEffect(() => {
    if (reported.current === active) return;
    reported.current = active;
    onActiveChange?.(active);
  }, [active]);
  const chosen = useRef<string>(undefined);
  // A closing menu dismisses every layer above it, so the panel opens once the menu has left the stack.
  useEffect(() => {
    if (open) { chosen.current = undefined; choose(undefined); show(false); return; }
    const view = anchor.current?.ownerDocument.defaultView;
    const frame = view?.requestAnimationFrame(() => {
      if (chosen.current === undefined) return;
      choose(chosen.current);
      show(true);
      chosen.current = undefined;
    });
    return () => { if (frame !== undefined) view?.cancelAnimationFrame(frame); };
  }, [open]);
  /** @param value - Row chosen by pointer or keyboard. */
  function select(value: string) {
    const route = rows.routes.get(value);
    if (!route) return;
    if (route.panel) chosen.current = value;
    else config.onExecute?.(toolbarMenuEvent(route));
  }
  return <QuirePopoverRoot open={panelOpen} onOpenChange={show} restoreFocus={panel?.item.overlayProps?.restoreFocus ?? true}
    finalFocusEl={() => anchor.current?.querySelector("button") ?? null}>
    <QuirePopoverAnchor>
      <div ref={anchor} className="qk-toolbar__menu">
        <QuireMenu minWidth={200} maxWidth={280} {...menu} className={cx("qk-toolbar__menu-panel", menu.className)} open={open} onOpenChange={onOpenChange} ariaLabel={label} items={rows.items} trigger={trigger} onSelect={select} />
      </div>
    </QuirePopoverAnchor>
    {panel && <ControlPanel key={key} item={panel.item} path={panel.path} open={panelOpen} config={config} onClose={() => show(false)} />}
  </QuirePopoverRoot>;
}
