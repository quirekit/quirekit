import { useMemo, useRef, useState, useLayoutEffect, type CSSProperties } from "react";
import { toolbarDefaults, toolbarMoreEntries, scrollLeftIcon, scrollRightIcon } from "@quirekit/ui/shared";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { MobileToolbar, Orientation, ownedItem, useNavigation } from "./navigation";
import { useScroll } from "../shared/scroll";
import { ToolbarMore } from "./more";
import { ToolbarMoreMenu } from "./menu/more";
import { useToolbarLayout } from "./collapse";
import { ToolbarBody } from "./entries";
import type { ToolbarConfig, QuireToolbarProps } from "./types";

/** @param props - Toolbar layout, focus policy and controls. @returns A single roving tab stop. */
export function QuireToolbar(props: QuireToolbarProps) {
  const { label, orientation: requested = toolbarDefaults.orientation, variant = toolbarDefaults.variant, align = toolbarDefaults.align,
    overflow, scrollbar = toolbarDefaults.scrollbar, loopFocus = toolbarDefaults.loopFocus, preserveFocus = toolbarDefaults.preserveFocus,
    onExecute, onToggle, onSelect, onOpenChange, renderItem, renderContent, renderers, context, sizing = "natural", unitsPerRow,
    popupPresentation = "anchored", style, className, onKeyDown, onKeyDownCapture, onPointerDown, onFocus, children, items, rows, mode,
    overflowRestoreFocus, overflowPortalTarget, onOverflowOpenChange, onOverflowContentElementChange, ...rest } = props;
  const root = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [open, change] = useState(false);
  const [panel, mount] = useState<HTMLElement | null>(null);
  const layout = useToolbarLayout(root, props, open || !!panel);
  const { mobile, units, shownRows } = layout;
  const [sheet, freeze] = useState(mobile);
  useLayoutEffect(() => { if (!open && !panel) freeze(mobile); }, [open, panel, mobile]);
  const more = useMemo(() => toolbarMoreEntries(layout.collapsed, layout.fixed), [layout.collapsed, layout.fixed]);
  useLayoutEffect(() => { if (!more.length && open) { change(false); onOverflowOpenChange?.(false, null); } },
    [more.length, open, onOverflowOpenChange]);
  const orientation = shownRows ? "horizontal" : requested;
  const horizontal = orientation === "horizontal";
  const enabled = horizontal && !units && (overflow ?? "scroll") === "scroll";
  // Unchanged entries keep their renderers. Commands still dispatch to the latest committed owner.
  const handlers = useRef({ onExecute, onOpenChange, onToggle, onSelect });
  useLayoutEffect(() => { handlers.current = { onExecute, onOpenChange, onToggle, onSelect }; });
  const dispatch = useMemo<Pick<ToolbarConfig, "onOpenChange" | "onExecute">>(() => ({
    onOpenChange: event => handlers.current.onOpenChange?.(event),
    onExecute: event => {
      const { onExecute, onToggle, onSelect } = handlers.current;
      onExecute?.(event);
      if (event.source === "toggle") onToggle?.(event.value, !!event.pressed);
      else onSelect?.(event.value);
    }
  }), []);
  const config = useMemo<ToolbarConfig>(() => ({
    Toolbar: QuireToolbar, renderItem, renderContent, renderers, context, units, popupPresentation, sizing,
    mobile, labels: mobile && !horizontal, ...dispatch
  }), [renderItem, renderContent, renderers, context, units, popupPresentation, sizing, mobile, horizontal, dispatch]);
  const navigation = useNavigation(root, viewport, orientation, loopFocus);
  const edges = useScroll(viewport, enabled);
  const text = useQuireKitMessages("toolbar");
  const classes = ["qk-toolbar", "qk-toolbar--" + orientation, "qk-toolbar--" + variant, horizontal && "qk-toolbar--align-" + align, mobile && "qk-toolbar--mobile",
    unitsPerRow !== undefined && "qk-toolbar--wrap", units && "qk-toolbar--collapse", className];

  /** @param step - Logical direction. @returns A pointer target outside the roving sequence. */
  function arrow(step: -1 | 1) {
    const previous = step < 0;
    return edges.overflow && <button type="button" tabIndex={-1} className="qk-toolbar__item qk-toolbar__scroll-button"
      data-qk-toolbar-scroll={previous ? "previous" : "next"} aria-label={previous ? text.scrollPrevious : text.scrollNext}
      disabled={previous ? !edges.previous : !edges.next} onClick={() => edges.scroll(step)}
      onPointerDown={event => { if (event.pointerType === "mouse" && event.button === 0) event.preventDefault(); }}>
      <QuireIcon data={previous !== edges.rtl ? scrollLeftIcon : scrollRightIcon} />
    </button>;
  }

  return <div {...rest} role="toolbar" ref={root} aria-label={label} aria-orientation={orientation}
    className={classes.filter(Boolean).join(" ")} data-overflowing={edges.overflow}
    style={unitsPerRow === undefined ? style : { ...style, "--qk-toolbar-units-per-row": String(unitsPerRow) } as CSSProperties}
    onFocus={event => { onFocus?.(event); navigation.focus(event.target); }}
    onKeyDownCapture={event => {
      onKeyDownCapture?.(event);
      // Closed selects yield horizontal navigation before Ark handles a value change.
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const item = ownedItem(event.currentTarget, event.target);
      if (!item?.hasAttribute("data-qk-toolbar-select") || item.getAttribute("aria-expanded") === "true") return;
      navigation.move(event);
      if (event.defaultPrevented) event.stopPropagation();
    }}
    onKeyDown={event => { onKeyDown?.(event); navigation.move(event); }}
    onPointerDown={event => {
      onPointerDown?.(event);
      if (preserveFocus && event.pointerType === "mouse" && event.button === 0 && ownedItem(event.currentTarget, event.target)) {
        event.preventDefault();
      }
    }}>
    {arrow(-1)}
    <div ref={viewport} data-qk-toolbar-viewport="" className={"qk-toolbar__viewport qk-toolbar__viewport--" + (enabled ? scrollbar : "visible")}>
      <div data-qk-toolbar-content="" className={"qk-toolbar__content" + (shownRows ? " qk-toolbar__content--rows" : enabled ? "" : " qk-toolbar__content--visible")}>
        <Orientation.Provider value={orientation}>
          <MobileToolbar.Provider value={mobile}>
            {children ?? <ToolbarBody items={layout.visible} rows={shownRows} config={config} />}
            {!!more.length && (layout.menu ? <ToolbarMoreMenu collapsed={layout.collapsed} fixed={layout.fixed} separated={layout.visible.length > 0}
              config={config} onActiveChange={(active, trigger) => { change(active); onOverflowOpenChange?.(active, trigger); }} />
              : <ToolbarMore items={more} config={config} parent={props} open={open}
              mobile={open || panel ? sheet : mobile} change={change} mount={mount} />)}
          </MobileToolbar.Provider>
        </Orientation.Provider>
      </div>
    </div>
    {arrow(1)}
  </div>;
}
