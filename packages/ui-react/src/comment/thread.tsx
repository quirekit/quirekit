import { formatCommentTime, type QuireKitCommentMessage } from "@quirekit/ui/shared";
import { useEffect, useRef } from "react";
import { QuireButton, QuireIconButton } from "../button/button";
import { QuireAvatar, QuireTag } from "../display";
import { QuireCard } from "../layout";
import { QuireMenu } from "../menu";
import { useQuireKitLocale, useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { useControllable } from "../shared/state";
import { cx } from "../shared/classes";
import { QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "../tooltip/tooltip";
import { CommentField } from "./field";
import { QuireCommentAction } from "./parts";
import type { QuireCommentThreadProps } from "./types";

/** @param props - Ordered messages, permissions and optional persisted drafts. @returns Thread with independent edit and reply interactions. */
export function QuireCommentThread(props: QuireCommentThreadProps) {
  const { active, messages, position, busy = false, resolved = false, quoteState = "text", mentions, variant, onActivate } = props;
  const text = useQuireKitMessages("comment");
  const locale = useQuireKitLocale();
  const [editing, edit] = useControllable(props.editingId, null, props.onEditingIdChange);
  const [draft, change] = useControllable(props.replyDraft, "", props.onReplyDraftChange);
  const [open, toggle] = useControllable(props.replyOpen, false, props.onReplyOpenChange);
  const previous = useRef(active);
  useEffect(() => {
    if (previous.current && !active && !draft.trim()) toggle(false);
    previous.current = active;
  }, [active, draft, toggle]);
  const expanded = active || open || editing !== null;
  const root = messages[0];
  const quote = quoteState === "text" ? props.quote ?? "" : quoteState === "none" ? ""
    : props.quoteLabel ?? { point: text.point, deleted: text.quoteDeleted, unavailable: text.quoteUnavailable }[quoteState];

  /** @param message - Message being displayed. @returns Author and compact time. */
  function author(message: QuireKitCommentMessage) {
    const by = message.author;
    return <><QuireAvatar size="xs" name={by.name} {...(by.avatar && { src: by.avatar })} />
      <strong className={message === root ? "qk-comment-thread__author" : "qk-comment-message__author"}>{by.name}</strong>
      {by.badge && <QuireTag size="xs" color="primary">{by.badge}</QuireTag>}
      <time className="qk-comment-thread__time" dateTime={message.time} title={message.time}>{formatCommentTime(message.time, locale)}</time></>;
  }
  /** @param message - Permission owner. @returns A direct action for a single reply permission or a menu. */
  function actions(message: QuireKitCommentMessage) {
    const main = message === root;
    if (!main && editing === message.id) return null;
    const items = [
      ...(message.editable && editing !== message.id ? [{ value: "edit", label: text.edit, icon: "edit", disabled: busy }] : []),
      ...(message.deletable ? [{ value: "delete", label: text.delete, icon: "trash", tone: "danger" as const, disabled: busy }] : [])
    ];
    if (!items.length) return null;
    /** @param action - Permitted operation. */
    function select(action: string) {
      if (busy) return;
      if (action === "edit") edit(message.id);
      else if (action === "delete") props.onDelete?.(message.id);
    }
    if (!main && items.length === 1) return <QuireCommentAction className="qk-comment-message__more"
      disabled={busy} label={items[0]!.label} icon={items[0]!.icon} onClick={() => select(items[0]!.value)} />;
    return <QuireTooltipRoot placement="top"><QuireTooltipTrigger asChild>
      <span className={main ? "qk-comment-thread__menu" : "qk-comment-message__menu"}>
        <QuireMenu aria-label={text.moreActions} items={items} placement="bottom-end" onSelect={select}
          trigger={<QuireIconButton size="xs" label={text.moreActions} {...(!main && { className: "qk-comment-message__more" })}>
            <QuireIcon name="moreHorizontal" /></QuireIconButton>} />
      </span></QuireTooltipTrigger><QuireTooltipContent content={text.moreActions} /></QuireTooltipRoot>;
  }
  /** Clear only when the host does not retain the submitted draft. */
  function clear() { change(""); toggle(false); }
  const header = <div className="qk-comment-thread__header">
    <button type="button" className="qk-comment-thread__target" aria-current={active || undefined} onClick={onActivate}>
      {root && author(root)}
    </button>
    <div className="qk-comment-thread__actions">
      {active && position && position.total > 1 && <div className="qk-comment-thread__stepper">
        <QuireCommentAction label={text.previous} icon="chevronUp" onClick={props.onPrevious} />
        <span className="qk-comment-thread__position qk-steady-value" data-widest={position.total + " / " + position.total}
          aria-label={text.position(position.index, position.total)}>{position.index} / {position.total}</span>
        <QuireCommentAction label={text.next} icon="chevronDown" onClick={props.onNext} />
      </div>}
      {props.actions}
      {props.resolvable && <QuireCommentAction color={resolved ? "success" : "neutral"} variant={resolved ? "soft" : "ghost"}
        disabled={busy} label={resolved ? text.reopen : text.resolve} icon="circleCheck" aria-pressed={resolved}
        onClick={resolved ? props.onReopen : props.onResolve} />}
      {root && actions(root)}
    </div>
  </div>;
  const footer = props.replyable && !resolved && (active || open) && <div className="qk-comment-thread__composer">
    <CommentField value={draft} onValueChange={change} showActions={open} onFocus={() => toggle(true)}
      placeholder={text.replyPlaceholder} label={text.reply} submit={text.send} busy={busy} mentions={mentions}
      onCancel={clear} onSubmit={(body, people) => { props.onReply?.(body, people); if (props.replyDraft === undefined) clear(); }} />
  </div>;
  return <QuireCard as="article" variant={variant === "plain" ? "plain" : "outline"} density="compact"
    className={cx("qk-comment-thread", variant === "plain" && "qk-comment-thread--plain")} aria-label={root?.author.name}
    data-active={active || undefined} data-resolved={resolved || undefined} header={header} footer={footer} onClick={e => {
      if (!active && !(e.target as Element).closest("button, a, input, textarea, [contenteditable], [role=menu]")) onActivate?.();
    }}>
    {quoteState !== "none" && <button type="button" className="qk-comment-thread__quote" data-state={quoteState}
      disabled={quoteState === "unavailable"} title={quote} aria-label={text.goToQuote(quote)} onClick={onActivate}>{quote}</button>}
    <div className="qk-comment-thread__messages">
      {(expanded ? messages : messages.slice(0, 1)).map((message, i) => <div key={message.id} className="qk-comment-message" data-reply={i ? "" : undefined}>
        {!!i && <div className="qk-comment-message__header">{author(message)}{actions(message)}</div>}
        {editing === message.id ? <div className="qk-comment-message__editor">{props.renderEditor ? props.renderEditor(message)
          : <CommentField initial={message} label={text.edit} submit={text.save} busy={busy} mentions={mentions} autofocus
            onCancel={() => edit(null)} onSubmit={(body, people) => { props.onEdit?.(message.id, body, people); edit(null); }} />}</div>
          : <div className="qk-comment-message__body">{props.renderBody ? props.renderBody(message) : message.body}
            {message.edited && <span className="qk-comment-message__edited">{text.edited}</span>}</div>}
      </div>)}
    </div>
    {!expanded && messages.length > 1 && <div><QuireButton variant="ghost" size="xs" onClick={onActivate}>{text.replies(messages.length - 1)}</QuireButton></div>}
    {resolved && <span className="qk-comment-thread__resolved"><QuireIcon name="circleCheck" size={12} />{text.resolved}</span>}
  </QuireCard>;
}
