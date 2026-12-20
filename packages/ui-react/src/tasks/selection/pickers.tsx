import { useId, type ReactNode } from "react";
import type { QuireKitChoiceSubmitRequest, QuireKitPresetSubmitRequest } from "@quirekit/ui/shared";
import { withoutRef, withRef } from "../../shared/react";
import { QuireButton } from "../../button/button";
import { QuireInput } from "../../fields";
import { QuirePresetGallery } from "../../gallery";
import { QuireListbox } from "../../navigation";
import { useQuireKitMessages } from "../../providers/context";
import { TaskSurface } from "../panel";
import { usePicker } from "./model";
import type { QuireChoicePickerProps, QuirePresetPickerProps } from "./types";

/** @param props - Draft, busy and error information. @returns A single announcement and command lane. */
function Footer({ picker, preset, error, status, confirmLabel }: {
  picker: ReturnType<typeof usePicker>; preset?: boolean; error: string | undefined; status: ReactNode; confirmLabel: string | undefined;
}) {
  const text = useQuireKitMessages(preset ? "presetPicker" : "choicePicker");
  const prefix = preset ? "qk-preset-picker" : "qk-choice-picker";
  const target = preset ? "qk-preset-picker__target" : "qk-task__target";
  const { busy, requestClose } = picker.task;
  return <div className={prefix + "__footer-content"} onKeyDownCapture={picker.guard}>
    <p className={prefix + "__status"} role={!busy && error ? "alert" : "status"} aria-atomic="true">{status}</p>
    <div className={prefix + "__actions"}>
      <QuireButton variant="soft" className={target} aria-disabled={busy || undefined} onClick={() => requestClose("cancel")}>{text.cancel}</QuireButton>
      {(picker.explicit || picker.failed) && <QuireButton className={target} color="primary" variant="solid"
        aria-disabled={busy || undefined} onClick={() => picker.confirm()}>{picker.failed ? text.retry : confirmLabel ?? text.confirm}</QuireButton>}
    </div>
  </div>;
}

/** @param props - Optional controlled collection, search and business submission. @returns A searchable adaptive picker. */
export const QuireChoicePicker = /* @__PURE__ */ withRef(function QuireChoicePicker(props: QuireChoicePickerProps) {
  const picker = usePicker(props);
  const text = useQuireKitMessages("choicePicker");
  const id = useId();
  const { task, draft, invalid, failed, unknown, summary } = picker;
  const { busy } = task;
  const error = invalid ? text.invalid : failed ? props.errorText ?? text.error : props.searchError;
  const status = props.renderStatus?.({ busy, error, selectedCount: draft.length }) ?? (busy ? text.submitting
    : error ?? (props.loading ? text.loading : unknown ? text.unknown : text.selected(draft.length)));
  const search = props.searchable && <div className="qk-choice-picker__search" onKeyDownCapture={picker.guard}>
    <label htmlFor={id}>{text.search}</label>
    <QuireInput id={id} type="search" width="100%" autoComplete="off" readOnly={busy}
      value={picker.query} onValueChange={picker.input} onCompositionStart={picker.start} onCompositionEnd={e => picker.end(e.currentTarget.value)} />
  </div>;
  return <TaskSurface {...withoutRef(props)} picker="choice" task={task} summary={summary} search={search}
    footer={<Footer {...{ picker, error, status }} confirmLabel={props.confirmLabel} />}>
    <div className="qk-choice-picker__options" aria-busy={busy || props.loading || undefined} aria-disabled={busy || undefined}
      onKeyDownCapture={picker.guard} onClickCapture={e => { if (busy) { e.preventDefault(); e.stopPropagation(); } }}>
      {props.loading && props.loadingContent && <div className="qk-choice-picker__loading">{props.loadingContent}</div>}
      <QuireListbox label={props.title} hideLabel items={picker.visible} value={draft} highlightedValue={picker.highlighted}
        selectionMode={props.selectionMode ?? "single"} selectOnHighlight={false} deselectable={false}
        contentClass="qk-choice-picker__list" itemClass="qk-choice-picker__item" onValueChange={picker.select} onHighlightChange={picker.highlight}
        {...(props.renderItem && { renderItem: props.renderItem })} empty={props.empty ?? <p>{props.loading ? text.loadingOptions : text.noMatches}</p>} />
    </div>
  </TaskSurface>;
});

/** @param props - Single value and preview renderer. @returns A gallery sharing the cancellation and confirmation model. */
export const QuirePresetPicker = /* @__PURE__ */ withRef(function QuirePresetPicker(props: QuirePresetPickerProps) {
  const requests = new WeakMap<QuireKitChoiceSubmitRequest, QuireKitPresetSubmitRequest>();
  /** @param request - Ordered draft snapshot. @returns Identical single-value object across service and events. */
  function single(request: QuireKitChoiceSubmitRequest) {
    const cached = requests.get(request);
    if (cached) return cached;
    const projected = Object.freeze({ ...request, value: request.value[0] ?? null, previousValue: request.previousValue[0] ?? null });
    requests.set(request, projected);
    return projected;
  }
  const { value, defaultValue, commitMode, disabled, defaultOpen, presentation, errorText, confirmLabel, finalFocusEl,
    onCloseRequest, description: _description, ...shared } = props;
  const picker = usePicker({
    ...shared, value: value === undefined ? undefined : value === null ? [] : [value], defaultValue: defaultValue == null ? [] : [defaultValue],
    selectionMode: "single", commitMode: commitMode ?? "explicit", disabled: !!disabled, defaultOpen: !!defaultOpen,
    presentation: presentation ?? "auto", ...(finalFocusEl && { finalFocusEl }), ...(onCloseRequest && { onCloseRequest }),
    submit: request => props.submit?.(single(request)), onValueChange: next => props.onValueChange?.(next[0] ?? null),
    onCommit: request => props.onCommit?.(single(request)),
    onError: details => props.onError?.({ request: single(details.request), error: details.error })
  });
  const { task, summary, draft, invalid, failed, unknown } = picker;
  const text = useQuireKitMessages("presetPicker");
  const error = invalid ? text.invalid : failed ? errorText ?? text.error : undefined;
  const status = task.busy ? text.submitting : error ?? (unknown ? text.unknown : draft.length ? text.selected : text.none);
  return <TaskSurface {...withoutRef(props)} picker="preset" task={task} summary={summary}
    footer={<Footer preset {...{ picker, error, status, confirmLabel }} />}>
    <div className="qk-preset-picker__options" aria-busy={task.busy || undefined} onKeyDownCapture={picker.guard}
      onClickCapture={e => { if (task.busy) { e.preventDefault(); e.stopPropagation(); } }}>
      <QuirePresetGallery label={props.title} hideLabel items={props.items} value={draft[0] ?? null}
        highlightedValue={picker.highlighted} onHighlightChange={picker.highlight}
        {...(props.maxColumns !== undefined && { maxColumns: props.maxColumns })}
        {...(props.minItemWidth && { minItemWidth: props.minItemWidth })}
        {...(props.renderPreview && { renderPreview: props.renderPreview })} empty={props.empty}
        onValueChange={next => picker.select(next === null ? [] : [next])} />
    </div>
  </TaskSurface>;
});
