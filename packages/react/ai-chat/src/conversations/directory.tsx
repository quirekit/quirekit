import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { conversationLabels, conversationRename, conversationTime, groupConversations } from "@quirekit/ai-chat/session";
import { QuireButton, QuireIcon, QuireIconButton, QuireInput, QuireScrollArea, QuireTypography } from "@quirekit/ui-react";
import type { ConversationDirectoryProps } from "./types";

/**
 * @param props - Directory bound to the current document, plus an optional close action for a switcher.
 * @returns Searchable, grouped conversations with inline actions. Typing in the composer leaves this list intact.
 */
export const ConversationDirectory = memo(function ConversationDirectory({
  controller, current, items, pending, locale, dismiss
}: ConversationDirectoryProps & { dismiss?: () => void }) {
  const text = conversationLabels(locale);
  const [query, search] = useState("");
  const [action, choose] = useState<{ id: string; kind:"actions"|"rename"|"confirm" }>();
  const [draft, change] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => groupConversations(items, query), [items,query]);
  const cancel = () => choose(undefined);

  // Detach the field's commit path before moving focus. Enter followed by blur must rename only once.
  const editing = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (action?.kind !== "rename") return;
    editing.current = action.id;
    input.current?.select();
    return () => { editing.current = undefined; };
  }, [action]);

  /** @param submit - Whether the field came from Enter/blur or a cancelled edit. */
  function finish(submit: boolean): void {
    const id = editing.current;
    if (id === undefined) return;
    editing.current = undefined;
    cancel();
    const title = submit && conversationRename(items, id, draft);
    if (title) void controller.renameConversation(id, title);
  }

  return <div className="qk-ai-conversations">
    <div className="qk-ai-conversations__search">
      <QuireInput value={query} onValueChange={search} size="sm" width="100%" clearable placeholder={text.search}
        aria-label={text.search} leading={<QuireIcon name="search" size={16}/>}/>
    </div>
    <QuireScrollArea className="qk-ai-conversations__scroll" label={text.list}>
      {!groups.length && <QuireTypography as="p" variant="helper" className="qk-ai-conversations__empty">
        {items.length ? text.none : text.empty}
      </QuireTypography>}
      {groups.map(group => <section key={group.id} className="qk-ai-conversations__group" aria-label={text.heading[group.id]}>
        <QuireTypography as="h3" variant="helper" className="qk-ai-conversations__heading">{text.heading[group.id]}</QuireTypography>
        {group.items.map(item => {
          const {id} = item;
          const mode = action?.id === id ? action.kind : undefined;
          return <div key={id} className="qk-ai-conversations__row" data-current={current === id || undefined} data-ai-conversation={id}
            onKeyDown={event => {
              if (!mode || event.nativeEvent.isComposing || (event.key !== "Escape" && !(mode === "rename" && event.key === "Enter"))) return;
              event.stopPropagation();
              event.preventDefault();
              if (mode === "rename") finish(event.key === "Enter");
              else cancel();
            }}>
            {mode === "rename" ? <div className="qk-ai-conversations__rename">
              <QuireInput ref={input} value={draft} onValueChange={change} size="sm" width="100%" aria-label={text.name}
                maxLength={80} onBlur={() => finish(true)}/>
            </div> : mode === "confirm" ? <div className="qk-ai-conversations__confirm" role="group" aria-label={text.confirm}>
              <QuireTypography as="span" variant="helper">{text.warning}</QuireTypography>
              <QuireButton size="xs" variant="ghost" onClick={cancel}>{text.cancel}</QuireButton>
              <QuireButton size="xs" variant="soft" color="danger" onClick={() => { cancel(); void controller.removeConversation(id); }}>{text.remove}</QuireButton>
            </div> : mode === "actions" ? <div className="qk-ai-conversations__actions" role="group" aria-label={text.actions}>
              <QuireButton size="xs" variant="ghost" onClick={() => { change(item.title); choose({id,kind:"rename"}); }}>{text.rename}</QuireButton>
              <QuireButton size="xs" variant="ghost" onClick={() => { cancel(); void controller.pinConversation(id,!item.pinned); }}>
                {item.pinned ? text.unpin : text.pin}
              </QuireButton>
              <QuireButton size="xs" variant="ghost" color="danger" onClick={() => choose({id,kind:"confirm"})}>{text.remove}</QuireButton>
              <QuireIconButton className="qk-ai-conversations__more" size="xs" variant="ghost" label={text.hide} onClick={cancel}>
                <QuireIcon name="close" size={16}/>
              </QuireIconButton>
            </div> : <>
              <QuireButton layout="content" type="button" className="qk-ai-conversations__item" aria-current={id === current || undefined}
                onClick={() => {
                  dismiss?.();
                  if (!pending && id !== current) void controller.openConversation(id);
                }}>
                <span className="qk-ai-conversations__name">{item.title || text.fresh}</span>
                <span className="qk-ai-conversations__time">{conversationTime(item.updatedAt, locale)}</span>
              </QuireButton>
              <QuireIconButton className="qk-ai-conversations__more" size="xs" variant="ghost" label={text.more} onClick={() => choose({id,kind:"actions"})}>
                <QuireIcon name="moreHorizontal" size={16}/>
              </QuireIconButton>
            </>}
          </div>;
        })}
      </section>)}
    </QuireScrollArea>
  </div>;
});
