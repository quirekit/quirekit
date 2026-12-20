import { createMessageListScroll } from "@quirekit/ui/shared";
import { memo, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { withRef } from "../../../shared/react";
import { QuireButton, QuireIconButton } from "../../../button/button";
import { QuireEmptyState } from "../../../display";
import { QuireScrollArea, type QuireScrollAreaHandle } from "../../../navigation";
import { useQuireKitMessages } from "../../../providers/context";
import { QuireIcon } from "../../../providers/icon";
import { cx } from "../../../shared/classes";
import { splitBindings } from "./bindings";
import { QuireChatMessage } from "./message";
import type { QuireChatMessageListProps, MessageRowProps } from "./types";

/** @param props - Stable message and list policy. @returns A registered wrapper and its host or default renderer. */
function MessageRow({ message, index, latest, actionsVisibility, nodes, renderMessage, onBranchChange,
  onCopy, onCopyError, ...bindings }: MessageRowProps) {
  const { messageId } = message;
  const register = useCallback((element: HTMLDivElement | null) => {
    if (element) nodes.set(messageId, element);
    else nodes.delete(messageId);
  }, [nodes, messageId]);
  return <div ref={register} className="qk-chat-message-list__item" role="listitem" data-message-key={messageId}>
    {renderMessage ? renderMessage({ message, index, latest, actionsVisibility })
      : <QuireChatMessage {...message} {...bindings} latest={latest} actionsVisibility={actionsVisibility}
        onBranchChange={onBranchChange} onCopy={() => onCopy?.({ messageId })}
        onCopyError={details => onCopyError?.({ ...details, messageId })} />}
  </div>;
}

const StableRow = memo(MessageRow);

/** @param props - One conversation and history loading policy. @returns A scrollable list retaining stable reading anchors. */
export const QuireChatMessageList = /* @__PURE__ */ withRef(function QuireChatMessageList(props: QuireChatMessageListProps) {
  const { bindings, rest } = splitBindings(props);
  const { messages, conversationId = "default", height = "24rem", label, hasOlder, loadingOlder = false,
    actionsVisibility = "auto", ref, empty, renderMessage, onLoadOlder, onFollowingChange, onBranchChange,
    onCopy, onCopyError, style, className, ...native } = rest;
  const text = useQuireKitMessages("chat").list;
  const area = useRef<QuireScrollAreaHandle>(null);
  const content = useRef<HTMLDivElement>(null);
  const keys = useMemo(() => messages.map(message => message.messageId), [messages]);
  const latest = useRef({ keys, conversationId, onFollowingChange });
  const [following, setFollowing] = useState(true);
  const [below, setBelow] = useState(false);
  const [scroll] = useState(() => createMessageListScroll({
    viewport: () => area.current?.getViewportElement() ?? null,
    keys: () => latest.current.keys,
    onFollowingChange: next => { setFollowing(next); latest.current.onFollowingChange?.(next); },
    onLatestBelowChange: setBelow
  }));
  useImperativeHandle(ref, () => ({ scrollToLatest: scroll.scrollToLatest, scrollToMessage: scroll.scrollToMessage }), [scroll]);
  useLayoutEffect(() => {
    scroll.mount(content.current);
    return scroll.dispose;
  }, [scroll]);
  useLayoutEffect(() => {
    const previous = latest.current;
    latest.current = { keys, conversationId, onFollowingChange };
    if (keys !== previous.keys || conversationId !== previous.conversationId) {
      scroll.update(conversationId !== previous.conversationId);
    }
  }, [scroll, keys, conversationId, onFollowingChange]);

  /** Move focus out of the disappearing jump button into the stable viewport. */
  function jump() {
    scroll.scrollToLatest();
    area.current?.getViewportElement()?.focus({ preventScroll: true });
  }

  return <div {...native} className={cx("qk-chat-message-list", className)} style={{ height, ...style }}
    data-fill={(style?.height ?? height) === "100%" || undefined} data-following={following}>
    <QuireScrollArea ref={area} className="qk-chat-message-list__area" label={label ?? text.label}
      viewportClass="qk-chat-message-list__viewport" onScroll={scroll.onScroll}>
      <div ref={content} className="qk-chat-message-list__content">
        {hasOlder && <div className="qk-chat-message-list__history">
          <QuireButton busy={loadingOlder} onClick={() => { if (!loadingOlder) onLoadOlder?.(); }}>{text.loadOlder}</QuireButton>
        </div>}
        {messages.length > 0 ? <div key={conversationId} className="qk-chat-message-list__list" role="list">
          {messages.map((message, index) => <StableRow key={message.messageId} message={message} index={index}
            latest={message.latest ?? index === messages.length - 1} actionsVisibility={message.actionsVisibility ?? actionsVisibility}
            nodes={scroll.nodes} renderMessage={renderMessage} onBranchChange={onBranchChange}
            onCopy={onCopy} onCopyError={onCopyError} {...bindings} />)}
        </div> : <div className="qk-chat-message-list__empty">
          {empty ?? <QuireEmptyState description={text.empty} />}
        </div>}
      </div>
    </QuireScrollArea>
    {!following && below && <div className="qk-chat-message-list__latest">
      <QuireIconButton label={text.latest} title={text.latest} shape="circle" size="lg"
        variant="ghost" color="neutral" onClick={jump}>
        <QuireIcon name="arrowDown" size={16} />
      </QuireIconButton>
    </div>}
  </div>;
});
