import { useId, useMemo, useRef, useState, useLayoutEffect } from "react";
import { groupActionSheetActions, type QuireKitDrawerRootApi } from "@quirekit/ui/shared";
import { QuireButton } from "../button/button";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { QuireDrawerRoot, QuireDrawerTrigger, QuireDrawerContent } from "./drawer";
import type { QuireActionSheetProps } from "./types";

/** @param props - Ordered commands and optional asynchronous task state. @returns A guarded action sheet. */
export function QuireActionSheet({ title, description, trigger, actions, closeOnSelect = true,
  busy, error, renderIcon, onSelect, onCloseRequest, ...root }: QuireActionSheetProps) {
  const text = useQuireKitMessages("actionSheet");
  const id = useId();
  const drawer = useRef<QuireKitDrawerRootApi>(null);
  const [pending, setPending] = useState(false);
  const groups = useMemo(() => groupActionSheetActions(actions), [actions]);
  // Let the host publish busy state before applying the close policy.
  useLayoutEffect(() => {
    if (!pending) return;
    setPending(false);
    if (closeOnSelect) drawer.current?.requestClose("action");
  }, [pending, closeOnSelect]);
  return <QuireDrawerRoot {...root} ref={drawer} side="bottom" dragEnabled={!busy}
    {...((busy || onCloseRequest) && { onCloseRequest: request => {
      if (busy) request.preventDefault();
      onCloseRequest?.(request);
    } })}>
    {trigger && <QuireDrawerTrigger asChild>{trigger}</QuireDrawerTrigger>}
    <QuireDrawerContent className="qk-action-sheet__surface" title={title} description={description} showClose={false}
      headerActions={<QuireButton variant="soft" className="qk-action-sheet__cancel" aria-disabled={busy || undefined}
        onClick={() => drawer.current?.requestClose("cancel")}>{text.cancel}</QuireButton>}
      footer={(busy || error) && <div className="qk-action-sheet__footer">
        {busy ? <p role="status" className="qk-action-sheet__status">{text.busy}</p>
          : <p role="alert" className="qk-action-sheet__error">{error}</p>}
      </div>}>
      <div className="qk-action-sheet" aria-busy={busy || undefined}>
        {groups.map((group, index) => <section key={index} className="qk-action-sheet__group"
          aria-labelledby={group.label ? id + index : undefined}>
          {group.label && <h3 id={id + index} className="qk-action-sheet__group-label">{group.label}</h3>}
          {group.actions.map(action => <button key={action.value} type="button" className="qk-action-sheet__action"
            disabled={action.disabled} aria-disabled={busy || undefined} data-danger={action.danger || undefined}
            onClick={() => { if (!busy && !pending) { setPending(true); onSelect?.(action.value); } }}>
            {(renderIcon || action.icon) && <span className="qk-action-sheet__icon" aria-hidden="true">
              {renderIcon?.(action) ?? (action.icon && <QuireIcon name={action.icon} size={20} />)}
            </span>}
            <span className="qk-action-sheet__copy">
              <span className="qk-action-sheet__label">{action.label}</span>
              {action.description && <span className="qk-action-sheet__description">{action.description}</span>}
            </span>
          </button>)}
        </section>)}
        {!actions.length && <p className="qk-action-sheet__empty">{text.empty}</p>}
      </div>
    </QuireDrawerContent>
  </QuireDrawerRoot>;
}
