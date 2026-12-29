import { createElement, type ReactNode } from "react";
import { QuireCommentAction, QuireCommentThread } from "@quirekit/ui-react";
import { commentBodyParts, type MdCommentCardModel, type MdCommentPart } from "@quirekit/md-editor-comments/controls";
import type { CommentsController } from "@quirekit/msfe-comments";
import type { MdEditorProps } from "../types";

/** @param part - Safe, parsed inline mark. @param key - Local sibling position. @returns Native text or semantic content. */
function render(part: MdCommentPart, key: number): ReactNode {
  if (typeof part === "string") return part;
  const props = part.href === undefined ? { key } : {
    key, href: part.href, target: "_blank", rel: "noopener noreferrer", className: part.className,
  };
  return createElement(part.tag, props, part.children.map(render));
}

/** @param props - Controller-owned card and navigation. @returns Shared thread, edits and host actions at one source anchor. */
export function CommentCard({ card, active, owner, sequence, activate, step, plain, mentions }: {
  card: MdCommentCardModel; active: boolean; owner: CommentsController; sequence: readonly { id: string }[];
  activate: (id: string, scroll?: boolean) => void; step: (direction: -1 | 1) => void; plain: boolean; mentions: MdEditorProps["mentions"];
}) {
  const index = sequence.findIndex(item => item.id === card.id);
  /** Advance to the next unresolved thread after the controller confirms this one. */
  function resolve() {
    const next = index >= 0 && sequence.length > 1 && sequence[(index + 1) % sequence.length];
    if (owner.resolve(card.id).ok && next) activate(next.id, true);
  }
  return <div data-md-comment={card.id}>
    <QuireCommentThread messages={card.messages} quote={card.quote} quoteState={plain ? "none" : card.quoteState}
      {...(card.quoteLabel && { quoteLabel: card.quoteLabel })} variant={plain ? "plain" : "card"} active={active}
      resolved={card.resolved} resolvable={card.resolvable} replyable={card.replyable} {...(mentions && { mentions })}
      {...(index >= 0 ? { position: { index: index + 1, total: sequence.length } } : {})}
      onActivate={() => activate(card.id)} onPrevious={() => step(-1)} onNext={() => step(1)}
      onResolve={resolve} onReopen={() => owner.reopen(card.id)}
      onReply={(body, people) => owner.reply(card.id, { body, mentions: people })}
      onEdit={(id, body, people) => owner.edit(card.id, id, { body, mentions: people })}
      onDelete={id => owner.remove(card.id, id)}
      renderBody={message => <span className="md-comment-body">{commentBodyParts(message.body).map(render)}</span>}
      actions={card.actions.map(action => <QuireCommentAction key={action.id} label={action.label} icon={action.icon} onClick={action.run} />)} />
  </div>;
}
