import type { MouseEvent } from "react";
import { withRef } from "../../../shared/react";
import { QuireButton, QuireIconButton } from "../../../button/button";
import { QuireIcon } from "../../../providers/icon";
import { cx } from "../../../shared/classes";
import { QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "../../../tooltip/tooltip";
import type { QuireChatMessageActionProps } from "./types";

/** @param props - Action, optional tooltip and native trigger bindings. @returns A labelled icon or text command. */
export const QuireChatMessageAction = /* @__PURE__ */ withRef(function QuireChatMessageAction({ action, tooltip = true, onAction, onClick, className, ...rest }: QuireChatMessageActionProps) {
  const bindings = {
    ...rest, size: "xs", busy: !!action.busy, disabled: !!action.disabled, color: action.danger ? "danger" : "neutral",
    variant: "ghost", "aria-pressed": action.pressed, "data-emphasis": action.danger ? "danger" : "muted",
    "data-action-id": action.id, className: cx("qk-chat-action", className),
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (!action.busy && !action.disabled && !event.defaultPrevented) onAction?.(action.id);
    }
  } as const;
  if (!action.icon) return <QuireButton {...bindings}>{action.label}</QuireButton>;
  const button = <QuireIconButton {...bindings} label={action.label}>
    <QuireIcon className="qk-chat-action__icon" name={action.icon} />
  </QuireIconButton>;
  return tooltip ? <QuireTooltipRoot {...(rest.id && { triggerId: rest.id })}>
    <QuireTooltipTrigger asChild>{button}</QuireTooltipTrigger>
    <QuireTooltipContent content={action.label} />
  </QuireTooltipRoot> : button;
});
