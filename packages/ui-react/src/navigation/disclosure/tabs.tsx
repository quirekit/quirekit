import { connectTabReveal, defaultControlSize, focusSelectedTab, requestTabClose, type QuireKitTabsClosing, type QuireKitTabsItem } from "@quirekit/ui/shared";
import { Tabs } from "@ark-ui/react/tabs";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
import { QuireIcon } from "../../providers/icon";
import { useQuireKitMessages } from "../../providers/context";
import type { QuireTabsProps } from "./types";

/**
 * Preserve the tabpanel target even when a lazy child has never mounted.
 * @param props - Visit policy and deferred contents of one panel.
 * @returns The active or retained content.
 */
function PanelBody(props: Pick<QuireTabsProps, "lazyMount" | "unmountOnExit"> & {
  selected: boolean; children: () => ReactNode;
}) {
  const [visited, setVisited] = useState(props.selected);
  useEffect(() => {
    if (props.selected && props.lazyMount) setVisited(true);
  }, [props.selected, props.lazyMount]);
  if (!props.selected && (props.unmountOnExit || (props.lazyMount && !visited))) return null;
  return props.children();
}

/** Inputs that complete a close request after the owner removed its tab. */
interface CloseSettlementProps {
  /** Current tabs. */
  items: readonly QuireKitTabsItem[];
  /** Request recorded before the owner was notified. */
  closing: RefObject<QuireKitTabsClosing | undefined>;
  /** Mounted tab list. */
  list: RefObject<HTMLDivElement | null>;
  /** Selected tab. */
  value: string | null;
  /** Selects a tab through the same path as a click. */
  select: (value: string) => void;
}

/**
 * Select the neighbour of a removed tab and keep keyboard focus in the list.
 * @param props - Current tabs, the pending request and the selection.
 * @returns Nothing; it only follows item changes.
 */
function CloseSettlement({ items, closing, list, value, select }: CloseSettlementProps) {
  useEffect(() => {
    const request = closing.current;
    if (!request || items.some(item => item.value === request.value)) return;
    closing.current = undefined;
    const next = value === request.value ? request.next : undefined;
    if (next !== undefined) select(next);
    if (!request.focused) return;
    if (next === undefined) focusSelectedTab(list.current);
    else list.current?.querySelector<HTMLElement>(`[role="tab"][data-value="${CSS.escape(next)}"]`)?.focus();
  }, [items]);
  return null;
}

/** @param props - Tab order, activation and content. @returns A keyboard-navigable tab set. */
export const QuireTabs = /* @__PURE__ */ withRef(function QuireTabs(props: QuireTabsProps) {
  const {
    label, items, value, defaultValue, onValueChange, renderTrigger, renderContent, renderPanels = true, wrap = false, onTriggerClick, onClose,
    contentPadding, orientation = "horizontal", size = defaultControlSize, activationMode = "automatic", loopFocus = true,
    lazyMount = false, unmountOnExit = false, className, ...root
  } = props;
  const list = useRef<HTMLDivElement>(null);
  const closing = useRef<QuireKitTabsClosing | undefined>(undefined);
  const text = useQuireKitMessages("tabs");
  /** @param item - Closable tab whose removal the owner should perform. */
  function requestClose(item: QuireKitTabsItem): void {
    closing.current = requestTabClose(items, item.value, list.current);
    onClose?.(item.value);
  }
  useLayoutEffect(() => list.current ? connectTabReveal(list.current) : undefined, []);
  return <Tabs.Root {...root} data-external={!renderPanels || undefined} value={value} defaultValue={defaultValue ?? items.find(item => !item.disabled)?.value}
    onValueChange={details => onValueChange?.(details.value)} orientation={orientation} activationMode={activationMode}
    loopFocus={loopFocus} className={cx("qk-tabs", "qk-tabs--" + orientation, className)}>
    <Tabs.Context>{tabs => <>
      <CloseSettlement items={items} closing={closing} list={list} value={tabs.value} select={tabs.setValue} />
      <Tabs.List ref={list} aria-label={label} className={cx("qk-tabs__list qk-tabs__list--" + orientation, wrap && orientation === "horizontal" && "qk-tabs__list--wrap")}>
        {items.map(item => {
          const closable = item.closable === true && item.disabled !== true;
          const trigger = <Tabs.Trigger key={item.value} value={item.value} disabled={item.disabled} onClick={event => onTriggerClick?.(item.value, event)}
            {...(item.panelId && { "aria-controls": item.panelId })} aria-keyshortcuts={closable ? "Delete" : undefined}
            onKeyDown={event => { if (closable && event.key === "Delete") requestClose(item); }}
            className={cx("qk-tabs__trigger qk-tabs__trigger--" + size, wrap && orientation === "horizontal" && "qk-tabs__trigger--wrap", closable && "qk-tabs__trigger--closable")}>
            {renderTrigger ? renderTrigger(item, tabs.value === item.value) : item.label}
          </Tabs.Trigger>;
          return closable ? <div key={item.value} className="qk-tabs__item" role="presentation"
            onMouseDown={event => { if (event.button === 1) event.preventDefault(); }}
            onAuxClick={event => { if (event.button === 1) requestClose(item); }}>
            {trigger}
            <button type="button" tabIndex={-1} className="qk-tabs__close" aria-label={text.close(item.label)}
              onMouseDown={event => event.preventDefault()} onClick={() => requestClose(item)}>
              <QuireIcon name="close" size={12} />
            </button>
          </div> : trigger;
        })}
        {(!wrap || orientation === "vertical") && <Tabs.Indicator className="qk-tabs__indicator" />}
      </Tabs.List>
      {renderPanels && <div className="qk-tabs__panels">
        {items.map(item => <Tabs.Content key={item.value} value={item.value} className="qk-tabs__content"
          data-padding={contentPadding}>
          <PanelBody selected={tabs.value === item.value} lazyMount={lazyMount} unmountOnExit={unmountOnExit}>
            {() => renderContent ? renderContent(item, tabs.value === item.value) : item.content}
          </PanelBody>
        </Tabs.Content>)}
      </div>}
    </>}</Tabs.Context>
  </Tabs.Root>;
});
