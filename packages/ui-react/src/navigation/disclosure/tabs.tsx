import { connectTabReveal,defaultControlSize } from "@quirekit/ui/shared";
import { Tabs } from "@ark-ui/react/tabs";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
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

/** @param props - Tab order, activation and content. @returns A keyboard-navigable tab set. */
export const QuireTabs = /* @__PURE__ */ withRef(function QuireTabs(props: QuireTabsProps) {
  const {
    label, items, value, defaultValue, onValueChange, renderTrigger, renderContent, renderPanels = true, wrap = false, onTriggerClick,
    contentPadding, orientation = "horizontal", size = defaultControlSize, activationMode = "automatic", loopFocus = true,
    lazyMount = false, unmountOnExit = false, className, ...root
  } = props;
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => list.current ? connectTabReveal(list.current) : undefined, []);
  return <Tabs.Root {...root} data-external={!renderPanels || undefined} value={value} defaultValue={defaultValue ?? items.find(item => !item.disabled)?.value}
    onValueChange={details => onValueChange?.(details.value)} orientation={orientation} activationMode={activationMode}
    loopFocus={loopFocus} className={cx("qk-tabs", "qk-tabs--" + orientation, className)}>
    <Tabs.Context>{tabs => <>
      <Tabs.List ref={list} aria-label={label} className={cx("qk-tabs__list qk-tabs__list--" + orientation, wrap && orientation === "horizontal" && "qk-tabs__list--wrap")}>
        {items.map(item => <Tabs.Trigger key={item.value} value={item.value} disabled={item.disabled} onClick={event => onTriggerClick?.(item.value, event)}
          {...(item.panelId && { "aria-controls": item.panelId })} className={cx("qk-tabs__trigger qk-tabs__trigger--" + size, wrap && orientation === "horizontal" && "qk-tabs__trigger--wrap")}>
          {renderTrigger ? renderTrigger(item, tabs.value === item.value) : item.label}
        </Tabs.Trigger>)}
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
