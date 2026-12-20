import { Steps, useSteps } from "@ark-ui/react/steps";
import { normalizeStep, type StepsActions } from "@quirekit/ui/shared";
import { useEffect, useImperativeHandle, useRef } from "react";
import { withRef } from "../../shared/react";
import { QuireEmptyState } from "../../display/feedback/empty-state";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireStepsProps } from "./types";

/** @param props - Sequence, validation, and host content. @returns An ordered process with persistent step bodies. */
export const QuireSteps = /* @__PURE__ */ withRef(function QuireSteps(props: QuireStepsProps) {
  const {
    items, label, value, defaultValue = 0, linear = true, orientation = "horizontal", density = "comfortable",
    disabled = false, busy = false, isStepValid, onValueChange, onComplete, onInvalid, renderIndicator,
    renderContent, completed, renderActions, ref, className, ...root
  } = props;
  const text = useQuireKitMessages("steps");
  const [current, change] = useControllable(value, defaultValue, onValueChange);
  const position = normalizeStep(current, items.length);
  const finished = items.length > 0 && position === items.length;
  const previous = useRef(finished);
  useEffect(() => {
    const entered = finished && !previous.current;
    previous.current = finished;
    if (entered) onComplete?.();
  }, [finished, onComplete]);
  const steps = useSteps({
    step: position, count: Math.max(1, items.length), linear, orientation, isStepValid,
    onStepChange: details => change(details.step), onStepInvalid: details => onInvalid?.(details.step)
  });

  /** @param index - Candidate position. @returns Whether the target is reachable without skipping unavailable items. */
  function available(index: number): boolean {
    return !disabled && !busy && items.length > 0 && index >= 0 && index <= items.length && !items[index]?.disabled;
  }

  const canNext = available(position + 1);
  const canPrevious = available(position - 1);
  const actions: StepsActions = {
    index: position, canNext, canPrevious, completed: finished,
    next: () => { if (canNext) steps.goToNextStep(); },
    previous: () => { if (canPrevious) steps.goToPrevStep(); },
    reset: () => { if (available(0)) steps.resetStep(); },
    goTo: index => {
      if (Number.isInteger(index) && available(index) && (!linear || index <= position)) steps.setStep(index);
    }
  };
  useImperativeHandle(ref, () => actions);
  const entries = items.map((item, index) => ({ item, index, current: index === position, completed: index < position }));
  return <Steps.RootProvider {...root} value={steps} aria-busy={busy || undefined}
    className={cx("qk-steps", "qk-steps--" + density, className)}>
    {!items.length ? <QuireEmptyState size="sm" title={text.empty} /> : <>
      <div className="qk-steps__viewport">
        {/* Apply native list and button roles after Ark, clearing its tab-only ARIA attributes. */}
        <ol {...steps.getListProps()} role="list" aria-owns={undefined} aria-orientation={undefined}
          aria-label={label} className="qk-steps__list">
          {entries.map(context => {
            const { item, index, current, completed } = context;
            return <Steps.Item key={item.key} index={index} asChild className="qk-steps__item">
              <li>
                <button {...steps.getTriggerProps({ index })} role="button" aria-selected={undefined} aria-current={current ? "step" : undefined}
                  aria-controls={renderContent ? steps.getItemState({ index }).contentId : undefined}
                  tabIndex={0} disabled={!available(index) || (linear && index > position)}
                  data-unavailable={disabled || item.disabled ? "" : undefined}
                  className={cx("qk-steps__trigger", !!item.error && "qk-steps__trigger--error")}
                  onClick={() => actions.goTo(index)}>
                  <Steps.Indicator className="qk-steps__indicator" data-error={item.error ? "" : undefined}>
                    {renderIndicator ? renderIndicator(context) : item.error || completed
                      ? <QuireIcon name={item.error ? "close" : "check"} size={16} /> : <span>{index + 1}</span>}
                  </Steps.Indicator>
                  <span className="qk-steps__copy">
                    <span className="qk-steps__title">{item.title}
                      {completed && !item.error && <span className="sr-only">{text.stepCompleted}</span>}
                    </span>
                    {item.description && <span className="qk-steps__description">{item.description}</span>}
                    {item.error && <span className="qk-steps__error">{item.error}</span>}
                    {item.disabled && item.disabledReason && <span className="qk-steps__description">{item.disabledReason}</span>}
                  </span>
                </button>
                {index < items.length - 1 && <Steps.Separator aria-hidden="true"
                  className={cx("qk-steps__separator", orientation === "vertical" && "qk-steps__separator--vertical")} />}
              </li>
            </Steps.Item>;
          })}
        </ol>
      </div>
      {renderContent && entries.map(context => <Steps.Content key={context.item.key} index={context.index}
        role="region" tabIndex={-1} className="qk-steps__content">{renderContent(context)}</Steps.Content>)}
      <Steps.CompletedContent className="qk-steps__content">{completed ?? <p className="m-0">{text.completed}</p>}</Steps.CompletedContent>
    </>}
    {renderActions && <div className="qk-steps__actions">{renderActions(actions)}</div>}
  </Steps.RootProvider>;
});
