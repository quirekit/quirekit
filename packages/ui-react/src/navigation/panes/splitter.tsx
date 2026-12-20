import { Splitter, useSplitter } from "@ark-ui/react/splitter";
import { cancellableSplitterRegistry } from "@quirekit/ui/shared";
import { Fragment, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { QuireSplitterProps } from "./types";

/** @param props - Panel order, sizing and resize notifications. @returns A labelled splitter with named separators. */
export const QuireSplitter = /* @__PURE__ */ withRef(function QuireSplitter(props: QuireSplitterProps) {
  const {
    id, label, panels, size, defaultSize = [], orientation = "horizontal", keyboardResizeBy = 10,
    handleSize = "sm", handleVariant = "line", disabled = false, bordered = true, onResizeStart, onResize,
    onResizeEnd, onSizeChange, onCollapse, onExpand, renderPanel, renderHandle, ref, className, ...frame
  } = props;
  const text = useQuireKitMessages("splitter");
  const api = useRef<ReturnType<typeof useSplitter> | null>(null);
  const [registry] = useState(() => cancellableSplitterRegistry(
    Splitter.createRegistry({ hitAreaMargins: { coarse: 15, fine: 5 } }),
    () => api.current
  ));
  const config = useMemo(() => panels.map(({ label: _label, ...panel }) => panel), [panels]);
  const command = useRef<{ panelId: string; collapse: boolean } | null>(null);
  const splitter = useSplitter({
    ...(id !== undefined && { id }), panels: config, orientation, keyboardResizeBy, registry,
    ...(size === undefined ? { defaultSize } : { size }),
    onResizeStart: () => onResizeStart?.(),
    onResize: details => {
      onSizeChange?.(details.size);
      onResize?.({ sizes: details.size, resizeTriggerId: details.resizeTriggerId });
    },
    onResizeEnd: details => onResizeEnd?.({ sizes: details.size, resizeTriggerId: details.resizeTriggerId }),
    onCollapse: details => {
      if (command.current?.panelId === details.panelId) command.current = null;
      onCollapse?.(details);
    },
    onExpand: details => {
      if (command.current?.panelId === details.panelId) command.current = null;
      onExpand?.(details);
    }
  });

  // The first programmatic transition may have no previous size in Ark's notification history.
  // Wait for the accepted geometry before filling that gap, including for controlled panels.
  useLayoutEffect(() => {
    api.current = splitter;
    const pending = command.current;
    if (!pending || !panels.some(panel => panel.id === pending.panelId)) return;
    const { panelId, collapse } = pending;
    if (splitter.isPanelCollapsed(panelId) !== collapse) return;
    command.current = null;
    const notify = collapse ? onCollapse : onExpand;
    notify?.({ panelId, size: splitter.getPanelSize(panelId) });
  });
  useImperativeHandle(ref, () => ({
    getSizes: splitter.getSizes, setSizes: splitter.setSizes, resetSizes: splitter.resetSizes, resizePanel: splitter.resizePanel,
    collapsePanel: panelId => {
      command.current = splitter.isPanelCollapsed(panelId) ? null : { panelId, collapse: true };
      splitter.collapsePanel(panelId);
    },
    expandPanel: (panelId, minSize) => {
      command.current = splitter.isPanelExpanded(panelId) ? null : { panelId, collapse: false };
      splitter.expandPanel(panelId, minSize);
    }
  }));

  return <div {...frame} className={cx("qk-splitter-frame", className)}>
    <Splitter.RootProvider value={splitter} aria-label={label}
      className={cx("qk-splitter", "qk-splitter--" + orientation, !bordered && "qk-splitter--borderless")}>
      {panels.map((panel, index) => {
        const after = panels[index + 1];
        return <Fragment key={panel.id}>
          <Splitter.Panel id={panel.id} className="qk-splitter__panel">
            {renderPanel ? renderPanel({ panel, index, size: splitter.getPanelSize(panel.id) })
              : <span className="qk-splitter__panel-label">{panel.label ?? panel.id}</span>}
          </Splitter.Panel>
          {after && <Splitter.ResizeTrigger id={`${panel.id}:${after.id}`} disabled={disabled}
            tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined}
            aria-label={text.resize(panel.label ?? panel.id, after.label ?? after.id)}
            aria-orientation={orientation === "horizontal" ? "vertical" : "horizontal"}
            className={cx("qk-splitter__handle", "qk-splitter__handle--" + handleSize, "qk-splitter__handle--" + handleVariant)}>
            <Splitter.ResizeTriggerIndicator className="qk-splitter__indicator">
              {renderHandle ? renderHandle({ before: panel, after, index, orientation })
                : <span className="qk-splitter__indicator-mark" />}
            </Splitter.ResizeTriggerIndicator>
          </Splitter.ResizeTrigger>}
        </Fragment>;
      })}
    </Splitter.RootProvider>
  </div>;
});
