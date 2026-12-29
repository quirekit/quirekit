import { copySelection, isSelectionAvailable, type QuireKitChoiceSubmitRequest } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { useTask } from "../session";
import type { QuireChoicePickerProps } from "./types";

/** @param props - Shared collection and lifecycle options. @returns Disposable drafts and independent request channels. */
export function usePicker(props: QuireChoicePickerProps) {
  const composing = useRef(false);
  const task = useTask({ ...props, onCloseRequest: request => {
    if (composing.current) request.preventDefault();
    else props.onCloseRequest?.(request);
  } });
  const { controller, submitting } = task;
  const [stored, store] = useState(() => copySelection(props.defaultValue ?? []));
  const committed = copySelection(props.value ?? stored);
  const fingerprint = JSON.stringify(committed);
  const [draft, edit] = useState(committed);
  const [failed, fail] = useState(false);
  const [invalid, invalidate] = useState(false);
  const [highlighted, highlight] = useState<string | null>(null);
  const [local, type] = useState(props.defaultQuery ?? "");
  const [pending, compose] = useState<string>();
  const previous = useRef<string>(undefined);
  const cache = useRef(new Map<string, string>());
  const explicit = props.selectionMode === "multiple" || props.commitMode === "explicit";
  const query = props.query ?? local;
  const term = query.trim().toLocaleLowerCase();
  const visible = !term || props.filter === "none" ? props.items : props.items.filter(item =>
    [item.label, ...(item.keywords ?? [])].some(value => props.filter === "startsWith"
      ? value.toLocaleLowerCase().startsWith(term) : value.toLocaleLowerCase().includes(term)));
  const retained = new Set([...committed, ...draft]);
  const labels = new Map([...cache.current].filter(([key]) => retained.has(key)));
  for (const item of props.items) labels.set(item.value, item.label);
  useLayoutEffect(() => { cache.current = labels; });
  useLayoutEffect(() => {
    controller.cancelSubmission();
    edit(committed);
    invalidate(false);
    fail(false);
  }, [task.open, fingerprint]);
  useLayoutEffect(() => {
    highlight(null);
    previous.current = undefined;
    composing.current = false;
    compose(undefined);
    type(props.defaultQuery ?? "");
  }, [task.open]);
  useLayoutEffect(() => {
    if (props.query !== previous.current) { previous.current = undefined; controller.cancelSearch(); }
  }, [props.query]);
  /** @param value - Post-composition input. */
  function input(value: string) {
    if (!task.open || task.busy) return;
    if (composing.current) { compose(value); return; }
    if (previous.current === value) return;
    previous.current = value;
    if (props.query === undefined) type(value);
    props.onQueryChange?.(value);
    const context = controller.startSearch();
    if (context) props.onSearchRequest?.(Object.freeze({ ...context, query: value }));
  }
  /** @param next - Snapshot including retained off-page selections. */
  async function confirm(next = draft) {
    if (!task.open || composing.current || submitting) return;
    if (!isSelectionAvailable(next, committed, props.items)) { invalidate(true); return; }
    const context = controller.startSubmission();
    if (!context) return;
    const request: QuireKitChoiceSubmitRequest = Object.freeze({ ...context, value: Object.freeze([...next]), previousValue: Object.freeze([...committed]) });
    fail(false);
    invalidate(false);
    try {
      // A synchronous host can echo its new value in the same React batch. Finish
      // publishing before that echo becomes a replacement of a pending request.
      const result = props.submit?.(request);
      if (result) await result;
      if (!controller.isCurrent(request, "submission")) return;
      if (props.value === undefined) store([...request.value]);
      props.onValueChange?.(request.value);
      props.onCommit?.(request);
      controller.finishSubmission(request);
      if (controller.snapshot().sessionId === request.sessionId) task.requestClose("action");
    } catch (error) {
      if (!controller.isCurrent(request, "submission")) return;
      controller.finishSubmission(request);
      if (error instanceof Error && error.name === "AbortError") return;
      fail(true);
      props.onError?.({ error, request });
    }
  }
  /** @param values - Candidate values from the current collection. */
  function select(values: readonly string[]) {
    if (!task.open || composing.current || submitting) return;
    const next = copySelection(values);
    if (props.selectionMode !== "multiple" && next.length > 1 || !isSelectionAvailable(next, committed, props.items)) return;
    edit(next);
    invalidate(false);
    fail(false);
    if (!explicit) void confirm(next);
  }
  return { task, draft, select, confirm, failed, invalid, explicit, highlighted, highlight, visible,
    summary: committed.map(value => labels.get(value) ?? value).join("、"), unknown: draft.some(value => !labels.has(value)),
    query: pending ?? query, input,
    start: () => { composing.current = true; compose(query); },
    end: (value: string) => { composing.current = false; compose(undefined); input(value); },
    guard(event: React.KeyboardEvent) {
      if ((composing.current || event.nativeEvent.isComposing || event.keyCode === 229) && ["Enter", "Escape"].includes(event.key)
        || submitting && ["Enter", " "].includes(event.key)) { event.preventDefault(); event.stopPropagation(); }
    }
  };
}
