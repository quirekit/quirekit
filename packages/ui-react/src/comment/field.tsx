import { isCurrentMention, lookupCommentMentions, mentionQuery, mentionLink, mentionsIn, type QuireKitCommentMention } from "@quirekit/ui/shared";
import { useEffect, useId, useRef, useState } from "react";
import { QuireButton } from "../button/button";
import { QuireAvatar } from "../display";
import { QuireTextarea } from "../fields";
import { QuireCard } from "../layout";
import { useQuireKitMessages } from "../providers/context";
import { useControllable } from "../shared/state";
import type { CommentFieldProps, QuireCommentDraftProps } from "./types";

/** @param props - Composer and optional mention provider. @returns A draft supporting IME, asynchronous lookup and keyboard selection. */
export function CommentField({ label, submit, autofocus, busy = false, mentions, placeholder, variant, initial,
  value, onValueChange, onFocus, onSubmit, onCancel, showActions = true }: CommentFieldProps) {
  const text = useQuireKitMessages("comment");
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [body, update] = useControllable(value, initial?.body ?? "", onValueChange);
  const [chosen] = useState(() => new Map(initial?.mentions?.map(item => [item.url, item])));
  const [pendingQuery, search] = useState<ReturnType<typeof mentionQuery>>(null);
  const query = mentions ? pendingQuery : null;
  const [options, results] = useState<readonly QuireKitCommentMention[] | null>();
  const [active, highlight] = useState(0);
  const plain = variant === "plain";
  useEffect(() => { if (autofocus) field.current?.focus(); }, [autofocus]);
  useEffect(() => {
    if (!query || !mentions) return;
    let stale = false;
    results(undefined);
    highlight(0);
    void lookupCommentMentions(mentions, query.text).then(items => { if (!stale) results(items); });
    return () => { stale = true; };
  }, [query, mentions]);
  /** @param next - Native text at the caret. */
  function refresh(next: string) {
    results(undefined);
    const input = field.current;
    search(mentions && input && input.selectionStart === input.selectionEnd ? mentionQuery(next, input.selectionStart) : null);
  }
  /** @returns Whether the caret still belongs to the search, dismissing stale choices on navigation. */
  function checkCaret() {
    if (!query || !field.current) return false;
    if (isCurrentMention(query, field.current)) return true;
    search(null);
    return false;
  }
  /** @param item - Replace only the active mention span. */
  function insert(item: QuireKitCommentMention) {
    if (!query || !field.current || !checkCaret()) return;
    const link = mentionLink(item) + " ";
    chosen.set(item.url, item);
    search(null);
    update(body.slice(0, query.start) + link + body.slice(field.current.selectionStart));
    const caret = query.start + link.length;
    requestAnimationFrame(() => { field.current?.focus(); field.current?.setSelectionRange(caret, caret); });
  }
  /** @param send - Submit or cancel the draft. */
  function finish(send: boolean) {
    if (busy || (send && !body.trim())) return;
    search(null);
    if (send) onSubmit?.(body, mentionsIn(body, chosen));
    else onCancel?.();
    if (plain) { update(""); chosen.clear(); }
  }
  return <><div className="qk-comment-field">
    <QuireTextarea ref={field} width="100%" size="sm" autoResize rows={plain || onFocus ? 1 : 2} maxRows={6} value={body}
      placeholder={placeholder} aria-label={label} disabled={busy} aria-autocomplete={mentions ? "list" : undefined}
      aria-controls={query ? id : undefined} aria-expanded={mentions ? !!query : undefined}
      aria-activedescendant={query && options?.length ? id + "-" + active : undefined}
      onValueChange={v => { update(v); refresh(v); }} onClick={() => refresh(body)} onFocus={() => onFocus?.()} onBlur={() => search(null)}
      onKeyUp={checkCaret} onSelect={checkCaret}
      onKeyDown={e => {
        if (busy || e.defaultPrevented || e.nativeEvent.isComposing || e.keyCode === 229) return;
        if (query && options?.length && checkCaret()) {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault(); highlight((active + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length); return;
          }
          if ((e.key === "Enter" || e.key === "Tab") && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
            e.preventDefault();
            if (!e.repeat) insert(options[active]!);
            return;
          }
        }
        if (e.key === "Escape" && !e.repeat) { e.preventDefault(); if (query) search(null); else finish(false); }
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (!e.repeat) finish(true); }
      }} />
    {query && <ul id={id} className="qk-comment-mentions" role="listbox" aria-label={text.mentionList}>
      {options?.map((item, i) => <li key={item.id} id={id + "-" + i} role="option" className="qk-comment-mentions__item"
        aria-selected={active === i} onMouseDown={e => { e.preventDefault(); insert(item); }} onMouseEnter={() => highlight(i)}>
        <span className="qk-comment-mentions__label">{item.label}</span>
        {item.description && <span className="qk-comment-mentions__description">{item.description}</span>}
      </li>)}
      {!options?.length && <li className="qk-comment-mentions__empty" role="presentation">
        <span role="status">{options === undefined ? text.mentionLoading : options === null ? text.mentionError : text.mentionEmpty}</span>
      </li>}
    </ul>}
  </div>
  {showActions && (!plain || !!body.trim()) && <div className="qk-comment-thread__composer-actions">
    {!initial && <small>{text.submitHint}</small>}
    <QuireButton variant="soft" size="xs" disabled={busy} onClick={() => finish(false)}>{text.cancel}</QuireButton>
    <QuireButton color="primary" variant="solid" size="xs" busy={busy} disabled={!body.trim()} onClick={() => finish(true)}>{submit}</QuireButton>
  </div>}</>;
}

/** @param props - New discussion entry. @returns Standalone card or reusable plain input. */
export function QuireCommentDraft({ variant = "card", author, quote, autofocus = true, ...props }: QuireCommentDraftProps) {
  const text = useQuireKitMessages("comment");
  const field = <CommentField {...props} autofocus={autofocus} variant={variant}
    placeholder={props.placeholder ?? text.draftPlaceholder} label={text.submit} submit={text.submit} />;
  if (variant === "plain") return <div className="qk-comment-draft--plain" aria-label={text.submit}>{field}</div>;
  return <QuireCard as="section" variant="outline" density="compact" className="qk-comment-thread qk-comment-draft"
    data-active="" aria-label={text.submit} header={author && <div className="qk-comment-thread__header">
      <span className="qk-comment-thread__target"><QuireAvatar size="xs" name={author.name} {...(author.avatar && { src: author.avatar })} />
        <strong className="qk-comment-thread__author">{author.name}</strong></span></div>}
    footer={<div className="qk-comment-thread__composer">{field}</div>}>
    {quote && <span className="qk-comment-thread__quote" data-state="text" title={quote}>{quote}</span>}
  </QuireCard>;
}
