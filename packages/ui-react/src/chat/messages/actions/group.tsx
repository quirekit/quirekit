import { useLocaleContext } from "@ark-ui/react/locale";
import { chatActionPresentation } from "@quirekit/ui/shared";
import { QuireMenu } from "../../../menu";
import { QuireClipboard } from "../../../navigation";
import { useQuireKitMessages } from "../../../providers/context";
import { cx } from "../../../shared/classes";
import { FocusBoundary } from "../shared/focus";
import { QuireChatMessageAction } from "./action";
import type { QuireChatMessageActionsProps } from "./types";

/** @param props - Message state and commands. @returns Available inline and menu actions with confirmed copy feedback. */
export function QuireChatMessageActions({ messageId, partId, actions, copyText, state = "complete", visibility = "always",
  latest = true, onAction, onCopy, onCopyError, className, ...rest }: QuireChatMessageActionsProps) {
  const { dir } = useLocaleContext();
  const labels = useQuireKitMessages("chat").message;
  const { active, available, inline, reveal, more } = chatActionPresentation({ actions, state, visibility, latest });

  /** @param id - Selected command, rechecked against the current visible set. */
  function dispatch(id: string) {
    const action = available.find(item => item.id === id);
    if (!action || action.disabled || action.busy) return;
    onAction?.({ actionId: id, ...(messageId !== undefined && { messageId }), ...(partId !== undefined && { partId }) });
  }

  return <FocusBoundary {...rest} className={cx("qk-chat-actions", className)} dir={dir} data-reveal={reveal || undefined} tabIndex={-1}>
    {copyText && !active && <QuireClipboard value={copyText} mode="icon" variant="text" onStatusChange={() => onCopy?.()}
      onCopyError={details => onCopyError?.(details)} renderControl={control => <QuireChatMessageAction
        action={{ id: "copy", label: control.error ? labels.copyError : control.copied ? labels.copied : labels.copy,
          icon: control.copied ? "check" : "copy", disabled: control.disabled }}
        aria-describedby={control.describedBy} aria-busy={control.copying || undefined}
        aria-disabled={control.copying || undefined} onAction={control.copy} />} />}
    {inline.map(action => <QuireChatMessageAction key={action.id} action={action} onAction={dispatch} />)}
    {more.length > 0 && <QuireMenu ariaLabel={labels.more} items={more} width="auto" maxWidth="16rem" onSelect={dispatch}
      trigger={<QuireChatMessageAction action={{ id: "more", label: labels.more, icon: "moreHorizontal" }} tooltip={false} />} />}
  </FocusBoundary>;
}
