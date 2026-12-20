import { useId, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState, type KeyboardEvent } from "react";
import { createChatInputCandidates, createChatInputHistory, deleteChatInputToken, equalChatInputTokens,
  insertChatInputToken, positionChatCandidates, rebaseChatInputTokens, type QuireKitChatInputSelection,
  type QuireKitChatInputSnapshot } from "@quirekit/ui/shared";
import { withRef } from "../../shared/react";
import { QuireTextarea } from "../../fields";
import { QuireCandidateList } from "../../gallery";
import { useQuireKitMessages } from "../../providers/context";
import type { QuireChatRichInputProps } from "./types";

/** @param props - Semantic draft and abortable candidate resolver. @returns Native input retaining selection during candidate navigation. */
export const QuireChatRichInput = /* @__PURE__ */ withRef(function QuireChatRichInput(props: QuireChatRichInputProps) {
  const { label, value, tokens, disabled, readOnly, rows = 2, maxRows = 8, placeholder, submitMode = "enter" } = props;
  const text = useQuireKitMessages("chat").composer;
  const field = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = "qk-chat-candidates-" + useId();
  const serial = useRef(0);
  const [history] = useState(createChatInputHistory);
  const [draft, display] = useState(value ?? props.defaultValue ?? "");
  // Native beforeinput precedes React's render. Keep a synchronous snapshot so IME and undo see the same transaction.
  const current = useRef<QuireKitChatInputSnapshot>({ text: draft, tokens: tokens ?? [], selection: { from: 0, to: 0 } });
  const pending = useRef<QuireKitChatInputSnapshot | null>(null);
  const composition = useRef<QuireKitChatInputSnapshot | null>(null);
  const latest = useRef(props);
  const [, invalidate] = useReducer(n => n + 1, 0);
  const [controller] = useState(() => createChatInputCandidates((q, signal) => latest.current.resolveCandidates(q, signal),
    error => latest.current.onCandidateError?.(error), invalidate));
  const list = controller.snapshot();
  const open = !disabled && !readOnly && !!list.query && !!list.items.length;
  useLayoutEffect(() => { latest.current = props; });
  useLayoutEffect(() => {
    const before = current.current;
    const next = value ?? before.text;
    const refs = tokens ?? (next === before.text ? before.tokens : []);
    if (next === before.text && equalChatInputTokens(refs, before.tokens)) return;
    current.current = { text: next, tokens: refs, selection: {
      from: Math.min(before.selection.from, next.length), to: Math.min(before.selection.to, next.length)
    } };
    display(next); history.clear(); controller.clear(); pending.current = composition.current = null;
  }, [value, tokens, history, controller]);
  useLayoutEffect(() => { if (disabled || readOnly) controller.clear(); }, [disabled, readOnly, controller]);
  useLayoutEffect(() => {
    if (open && field.current && panel.current) return positionChatCandidates(field.current, panel.current);
  }, [open]);
  /** @returns Defensive copy for the host and the history. */
  function snapshot(): QuireKitChatInputSnapshot {
    const data = current.current;
    return { ...data, tokens: [...data.tokens], selection: { ...data.selection } };
  }
  /** Read the caret after native typing, selection or composition. */
  function read() {
    const input = field.current;
    if (!input) return;
    const selection = { from: input.selectionStart, to: input.selectionEnd };
    const previous = current.current.selection;
    if (selection.from !== previous.from || selection.to !== previous.to) {
      current.current = { ...current.current, selection };
      latest.current.onSelectionChange?.(selection);
    }
    if (!composition.current && input === input.ownerDocument.activeElement && !latest.current.disabled && !latest.current.readOnly)
      controller.refresh(current.current.text, selection.from === selection.to ? selection.to : null, current.current.tokens);
  }
  /** @param selection - Selection in native UTF-16 offsets. */
  function select(selection: QuireKitChatInputSelection) {
    field.current?.setSelectionRange(selection.from, selection.to);
    current.current = { ...current.current, selection };
    latest.current.onSelectionChange?.(selection);
    read();
  }
  useImperativeHandle(props.ref, () => ({ focus: options => field.current?.focus(options), setSelection: select, getSnapshot: snapshot }));
  /** @param next - Coherent post-edit state. @param restoreCaret - Programmatic replacement requires explicit selection restoration. */
  function commit(next: QuireKitChatInputSnapshot, restoreCaret = true) {
    pending.current = null;
    current.current = next;
    display(next.text);
    latest.current.onValueChange?.(next.text);
    latest.current.onTokensChange?.(next.tokens);
    latest.current.onChange?.(snapshot());
    if (restoreCaret) {
      controller.clear();
      queueMicrotask(() => {
        if (!field.current || current.current.text !== next.text) return;
        field.current.focus(); select(next.selection);
      });
    } else { latest.current.onSelectionChange?.(next.selection); read(); }
  }
  /** @param redo - Navigate forward in semantic history. */
  function restore(redo: boolean) {
    const step = history.step(redo ? "redo" : "undo", snapshot());
    if (step) commit(step);
  }
  /** @param edit - Complete text and atomic reference insertion or deletion. */
  function replace(edit: { text: string; tokens: QuireKitChatInputSnapshot["tokens"]; caret: number }) {
    history.push(snapshot());
    commit({ text: edit.text, tokens: edit.tokens, selection: { from: edit.caret, to: edit.caret } });
  }
  /** @param key - Enabled result key. */
  function choose(key: string) {
    const item = list.items.find(candidate => candidate.key === key && !candidate.disabled);
    if (!item || !list.query || disabled || readOnly) return;
    const before = current.current;
    replace(insertChatInputToken(before.text, before.tokens, list.query, key, item.insertText ?? item.label, id + "-" + ++serial.current));
  }
  useLayoutEffect(() => {
    const input = field.current!;
    /** @param event - Native history, mobile deletion or pre-edit selection. */
    function before(event: InputEvent) {
      if (input.disabled || input.readOnly || event.isComposing) return;
      if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
        event.preventDefault(); restore(event.inputType === "historyRedo"); return;
      }
      read();
      pending.current = snapshot();
      if (event.inputType === "deleteContentBackward" || event.inputType === "deleteContentForward") {
        const edit = deleteChatInputToken(pending.current, event.inputType === "deleteContentBackward" ? "backward" : "forward");
        if (edit) { event.preventDefault(); replace(edit); }
      }
    }
    input.addEventListener("beforeinput", before);
    return () => { input.removeEventListener("beforeinput", before); controller.clear(); };
  }, [controller, history]);
  /** @param e - Native editor shortcut. */
  function keydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.nativeEvent.isComposing || e.keyCode === 229 || composition.current || disabled || readOnly) return;
    const shortcut = e.metaKey || e.ctrlKey;
    if (shortcut && !e.altKey && /^[zy]$/i.test(e.key)) {
      e.preventDefault(); restore(e.key.toLowerCase() === "y" || e.shiftKey); return;
    }
    if (shortcut || e.altKey) return;
    if (open && !e.shiftKey) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); controller.move(e.key === "ArrowDown" ? 1 : -1); return; }
      if (e.key === "Escape") { e.preventDefault(); controller.dismiss(); return; }
      if (e.key === "Enter") { e.preventDefault(); if (!e.repeat && list.active) choose(list.active.key); return; }
    }
    if (e.key === "Backspace" || e.key === "Delete") {
      read();
      const edit = deleteChatInputToken(snapshot(), e.key === "Backspace" ? "backward" : "forward");
      if (edit) { e.preventDefault(); replace(edit); }
    }
    if (e.key === "Enter" && submitMode === "enter" && !e.shiftKey) {
      e.preventDefault();
      if (!e.repeat && !list.loading) props.onSubmit?.(snapshot());
    }
  }
  return <div className="qk-chat-rich-input" role="combobox" aria-label={label} aria-expanded={open}
    aria-controls={open ? id : undefined} data-candidates-open={open || undefined}>
    <QuireTextarea ref={field} value={draft} aria-label={label} placeholder={placeholder ?? text.placeholder} variant="embedded"
      size="md" width="100%" rows={rows} maxRows={maxRows} autoResize disabled={disabled} readOnly={readOnly}
      enterKeyHint={submitMode === "enter" && !open && !list.loading ? "send" : "enter"}
      aria-autocomplete="list" aria-controls={open ? id : undefined}
      aria-activedescendant={open && list.activeIndex >= 0 ? id + "-item-" + list.activeIndex : undefined}
      onFocus={read} onBlur={controller.clear} onKeyDown={keydown} onClick={read} onKeyUp={read} onSelect={read}
      onValueChange={next => {
        const before = pending.current ?? snapshot();
        if (!composition.current) history.push(before);
        const input = field.current!;
        commit({ text: next, tokens: rebaseChatInputTokens(before.text, next, before.tokens, before.selection),
          selection: { from: input.selectionStart, to: input.selectionEnd } }, false);
      }}
      onCompositionStart={() => { composition.current = snapshot(); pending.current = null; controller.clear(); }}
      onCompositionEnd={() => queueMicrotask(() => {
        const previous = composition.current;
        if (previous && (previous.text !== current.current.text || !equalChatInputTokens(previous.tokens, current.current.tokens))) history.push(previous);
        composition.current = null; read();
      })} />
    {open && <div ref={panel} className="qk-chat-rich-input__candidates">
      <QuireCandidateList id={id} label={text.candidates} items={list.items} {...(list.active && { activeKey: list.active.key })} onSelect={choose} />
    </div>}
  </div>;
});
