import { NavigationMenu } from "@ark-ui/react/navigation-menu";
import { Collapsible } from "@ark-ui/react/collapsible";
import { useLocaleContext } from "@ark-ui/react/locale";
import { defaultControlSize, containsCurrent, guardHoverClick, containPointerLeave, normalizeExpansion, positionNavigationContent,
  hasDescription, type QuireKitNavigationMenuItem, type QuireKitNavigationMenuLink } from "@quirekit/ui/shared";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import { QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "../tooltip/tooltip";
import type { QuireNavigationMenuProps } from "./types";

const base = "qk-navigation-menu__";
const indicator = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;

/** @param props - Active popup with matched trigger handling. @returns In-place content that clips to the viewport. */
function Panel({ open, trigger, side, grid, rich, children }: { open: boolean; trigger: "hover" | "click"; side: boolean;
  grid: boolean; rich: boolean; children: ReactNode }) {
  const [node, mount] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (!open || !node) return;
    const stop = positionNavigationContent(node, { side, grid, rich });
    /** @param event - Keep a click-open panel stable while traversing gaps. */
    const leave = (event: PointerEvent) => containPointerLeave(event, trigger);
    node.addEventListener("pointerleave", leave, true);
    return () => { stop?.(); node.removeEventListener("pointerleave", leave, true); };
  }, [open, trigger, node, side, grid, rich]);
  return <NavigationMenu.Content ref={mount} className={cx(base + "panel", base + "positioned", side && base + "flyout",
    grid ? base + "panel--grid" : rich && base + "panel--rich")}>{children}</NavigationMenu.Content>;
}

/** @param props - Tree, selected destination and expansion policy. @returns Semantic links and disclosures. */
export function QuireNavigationMenu({ items, ariaLabel, orientation = "horizontal", panelLayout = "list", currentKey,
  value, defaultValue = [], size = defaultControlSize, density = "regular", disabled = false, trigger = "click", highlight = true,
  collapsed, tooltip = true, renderLeading, renderTrailing, onValueChange, onNavigate, className, ...attrs }: QuireNavigationMenuProps) {
  const text = useQuireKitMessages("navigationMenu");
  const label = ariaLabel ?? attrs["aria-label"] ?? text.label;
  const locale = useLocaleContext();
  const vertical = orientation === "vertical";
  const rail = vertical && !!collapsed;
  const [raw, change] = useControllable(value, defaultValue, onValueChange);
  const [flyout, openFlyout] = useState("");
  const expanded = normalizeExpansion(items, raw, vertical, disabled);
  const current = rail ? normalizeExpansion(items, [flyout], false, disabled)[0] : expanded[0];
  const previous = useRef(trigger);
  const normalized = JSON.stringify(expanded);
  const original = JSON.stringify(raw);
  useEffect(() => {
    if (previous.current !== trigger) {
      previous.current = trigger;
      if (!vertical) change([]);
      openFlyout("");
    } else if (original !== normalized) change(JSON.parse(normalized));
    if (!rail || !current) openFlyout("");
  }, [trigger, original, normalized, current, rail, vertical, change]);
  if (!items.length) return null;

  /** @param item - Group or destination. @param compact - Icon-only rail. @returns Shared entry label. */
  function content(item: QuireKitNavigationMenuItem, compact = false) {
    const state = { item, current: !item.children && item.key === currentKey };
    return <>{(compact || renderLeading) && <span className={base + "adornment"} aria-hidden={compact || undefined}>
      {renderLeading ? renderLeading(state) : item.label.slice(0, 1)}</span>}
      {compact && item.children ? <span className="sr-only">{item.label}</span>
        : <span className={base + "copy"}><span>{item.label}</span>{item.description && <span className={base + "description"}>{item.description}</span>}</span>}
      {!compact && renderTrailing && <span className={base + "adornment"}>{renderTrailing(state)}</span>}</>;
  }
  /** @param item - Destination. @param unavailable - Inherited group state. @param owner - Ark navigation owner. @param compact - Rail mode. @returns A safe native link or inert label. */
  function link(item: QuireKitNavigationMenuLink, unavailable: boolean, owner?: string, compact = false) {
    const selected = item.key === currentKey;
    const shared = { className: cx(base + "link", compact && base + "rail-button"), "aria-current": selected ? "page" as const : undefined };
    const children = content(item, compact);
    if (unavailable || !item.href) return <span {...shared} aria-disabled={unavailable || undefined}>{children}</span>;
    const props = { ...shared, href: item.href, target: item.target, rel: item.rel ?? (item.target === "_blank" ? "noopener noreferrer" : undefined),
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        if (rail) openFlyout("");
        if (!vertical && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) change([]);
        onNavigate?.(item, event);
      } };
    return owner ? <NavigationMenu.Link {...props} current={selected} value={owner}>{children}</NavigationMenu.Link> : <a {...props}>{children}</a>;
  }
  /** @param entries - Nested entries. @param parentDisabled - Inherited state. @param owner - Horizontal panel with static group headings. @returns Recursive list. */
  function tree(entries: readonly QuireKitNavigationMenuItem[], parentDisabled: boolean, owner?: string): ReactNode {
    return <ul className={base + (owner ? "children" : "vertical-list")} dir={locale.dir}>{entries.map(item => {
      const locked = parentDisabled || !!item.disabled;
      return <li key={item.key} className={base + "child"}>
        {!item.children ? link(item, locked, owner) : owner ? <>
          <span className={base + "group-label"} aria-disabled={locked || undefined}>{item.label}</span>
          {tree(item.children, locked, owner)}
        </> : <Collapsible.Root open={expanded.includes(item.key)} disabled={locked || !item.children.length}
          onOpenChange={e => change(e.open ? [...expanded, item.key] : expanded.filter(key => key !== item.key))}>
          <Collapsible.Trigger className={base + "trigger"} data-current-parent={!locked && containsCurrent(item, currentKey) || undefined}>
            {content(item)}<Collapsible.Indicator className={base + "indicator"}>{indicator}</Collapsible.Indicator>
          </Collapsible.Trigger>
          <Collapsible.Content className={base + "disclosure"}>{tree(item.children, locked)}</Collapsible.Content>
        </Collapsible.Root>}
      </li>;
    })}</ul>;
  }
  const nav = { ...attrs, "aria-label": label, className: cx("qk-navigation-menu", !vertical && "qk-navigation-menu--" + size,
    "qk-navigation-menu--" + orientation, "qk-navigation-menu--density-" + density, rail && "qk-navigation-menu--collapsed",
    !highlight && "qk-navigation-menu--plain", className) };
  if (vertical && !rail) return <nav {...nav}>{tree(items, disabled)}</nav>;
  const list = <NavigationMenu.List asChild><ul className={base + (rail ? "vertical-list" : "list")}>
    {items.map(item => {
      const locked = disabled || !!item.disabled || item.children?.length === 0;
      const control = item.children ? <NavigationMenu.Trigger disabled={locked} aria-label={rail ? item.label : undefined}
        className={cx(base + "trigger", rail && base + "rail-button")} data-current-parent={!locked && containsCurrent(item, currentKey) || undefined}
        onClickCapture={e => { guardHoverClick(e.nativeEvent, trigger); if (e.nativeEvent.cancelBubble) e.stopPropagation(); }}>
        {content(item, rail)}{!rail && <span className={base + "indicator"}>{indicator}</span>}
      </NavigationMenu.Trigger> : link(item, locked, item.key, rail);
      return <NavigationMenu.Item key={item.key} value={item.key} disabled={locked} asChild><li className={base + "item"}>
        {rail ? <QuireTooltipRoot placement="right" openDelay={300} disabled={!tooltip || current === item.key}>
          <QuireTooltipTrigger asChild><span className="inline-flex">{control}</span></QuireTooltipTrigger>
          <QuireTooltipContent content={item.label} showArrow={false} />
        </QuireTooltipRoot> : control}
        {item.children && <Panel open={current === item.key} trigger={trigger} side={rail} grid={!rail && panelLayout === "grid"}
          rich={!rail && hasDescription(item.children)}>
          {rail && <span className={base + "group-label"}>{item.label}</span>}
          {tree(item.children, locked, rail ? undefined : item.key)}
        </Panel>}
      </li></NavigationMenu.Item>;
    })}
  </ul></NavigationMenu.List>;
  const machine = { orientation, value: current ?? "", disableHoverTrigger: trigger === "click",
    disablePointerLeaveClose: trigger === "click", translations: { rootLabel: label } };
  return rail ? <nav {...nav}><NavigationMenu.Root asChild {...machine} onValueChange={e => openFlyout(e.value)}>
    <div>{list}</div></NavigationMenu.Root></nav>
    : <NavigationMenu.Root asChild {...machine} onValueChange={e => change(e.value ? [e.value] : [])}><nav {...nav}>{list}</nav></NavigationMenu.Root>;
}
