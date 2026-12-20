import { transferItems, transferMove, type QuireKitTransferSide } from "@quirekit/ui/shared";
import { useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { withRef } from "../../shared/react";
import { QuireButton } from "../../button/button";
import { useChoices } from "../../fields/choice/model";
import { useControl } from "../../fields/shared/control";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { Panel } from "./panel";
import type { QuireTransferProps } from "./types";

/** @param props - Candidates and target membership. @returns Two lists submitting only committed target values. */
export const QuireTransfer = /* @__PURE__ */ withRef(function QuireTransfer(props: QuireTransferProps) {
  const { field, input } = useControl();
  const root = useRef<HTMLDivElement>(null);
  const { value, update, disabled, readOnly, invalid } = useChoices(props, root);
  const id = useId();
  const text = useQuireKitMessages("transfer");
  const { items, label = text.label, required = field?.required ?? false, hideLabel, form, name, className } = props;
  const controlId = props.id ?? field?.ids.control ?? id + "-input";
  const labelId = field?.ids.label ?? id + "-label";
  const help = cx(props["aria-describedby"], input?.["aria-describedby"], invalid && input?.["aria-errormessage"]) || undefined;
  const source = useMemo(() => transferItems(items, value, "source"), [items, value]);
  const target = useMemo(() => transferItems(items, value, "target"), [items, value]);
  const [pendingSource, selectSource] = useState<string[]>([]);
  const [pendingTarget, selectTarget] = useState<string[]>([]);
  const add = transferMove(items, value, pendingSource, "target");
  const remove = transferMove(items, value, pendingTarget, "source");
  const restore = useRef<QuireKitTransferSide | null>(null);
  const options = { disabled, searchable: props.searchable, density: props.density, ...(props.renderItem && { renderItem: props.renderItem }) };

  /** @param side - List to focus, defaulting to available items. */
  function focus(side: QuireKitTransferSide = "source") {
    if (!disabled) root.current?.querySelector<HTMLElement>('[data-transfer-side="' + side + '"] [role="listbox"]')?.focus({ preventScroll: true });
  }
  useImperativeHandle(props.ref, () => ({ focus }));
  useLayoutEffect(() => { selectSource([]); selectTarget([]); }, [value]);
  useLayoutEffect(() => { if (restore.current) focus(restore.current); restore.current = null; });

  /** @param direction - Destination, preserving disabled items and identifiers missing from the current page. */
  function move(direction: QuireKitTransferSide) {
    const next = direction === "target" ? add : remove;
    if (readOnly || disabled || !next.keys.length) return;
    update(next.value);
    props.onChange?.({ ...next, direction });
    selectSource([]);
    selectTarget([]);
    restore.current = direction === "target" ? "source" : "target";
  }
  return <div ref={root} role="group" className={cx("qk-transfer", className)}
    aria-labelledby={props["aria-labelledby"] ?? labelId} aria-describedby={help}
    aria-disabled={disabled || undefined} aria-invalid={invalid || undefined}
    data-invalid={invalid ? "" : undefined} data-disabled={disabled ? "" : undefined} data-readonly={readOnly ? "" : undefined}>
    {!field && <label id={labelId} htmlFor={controlId} className={cx("qk-transfer__label", hideLabel && "sr-only")}>
      {label}{required && <span className="qk-transfer__required" aria-hidden="true">*</span>}
    </label>}
    <div className="qk-transfer__layout">
      <Panel {...options} side="source" label={props.sourceLabel ?? text.source} items={source} selected={pendingSource} select={selectSource} />
      <div className="qk-transfer__actions">
        <QuireButton size="sm" variant="outline" disabled={disabled || readOnly || !add.keys.length} onClick={() => move("target")}
          trailing={<span className="qk-transfer__arrow"><QuireIcon name="arrowRight" size={16} /></span>}>{text.add}</QuireButton>
        <QuireButton size="sm" variant="outline" disabled={disabled || readOnly || !remove.keys.length} onClick={() => move("source")}
          leading={<span className="qk-transfer__arrow"><QuireIcon name="arrowLeft" size={16} /></span>}>{text.remove}</QuireButton>
      </div>
      <Panel {...options} side="target" label={props.targetLabel ?? text.target} items={target} selected={pendingTarget} select={selectTarget}
        unavailable={value.length - target.length} />
    </div>
    {value.map(key => <input key={key} type="hidden" name={name} form={form} value={key} disabled={disabled} />)}
    <input id={controlId} className="sr-only" tabIndex={-1} aria-label={label} aria-describedby={help}
      value={value.length ? "selected" : ""} form={form} disabled={disabled} readOnly={readOnly} required={required}
      onChange={event => { event.currentTarget.value = value.length ? "selected" : ""; }} onFocus={() => focus()}
      onInvalid={event => { event.preventDefault(); props.onInvalid?.(event); focus(); }} />
  </div>;
});
