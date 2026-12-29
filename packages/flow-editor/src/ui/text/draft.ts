import { applyFlowchartTextFormat, readFlowchartTextLink, replaceFlowchartText,
  type FlowchartNode, type FlowchartTextPatch, type FlowchartTextSpan } from "@quirekit/flowchart";
import { normalizeHexColor } from "@quirekit/ui";
import { flowEditorText } from "../../locale/resolve";
import type { FlowTextDraft } from "./types";

/** @param node - Caption snapshot. @param from - Start offset. @param to - End offset.
 * @returns Overrides spanning the entire selection. */
function activeSpan(node: FlowchartNode, from: number, to: number) {
  return node.textSpans?.find(item => item.from <= from && item.to >= to);
}

/** @param node - Uncommitted caption. @param from - Native selection start. @param to - Native selection end.
 * @returns Controls inherited by the selected range. */
function selection(node: FlowchartNode, from: number, to: number) {
  const span = activeSpan(node, from, to);
  return { from, to, size: String(span?.fontSize ?? node.style.fontSize ?? 14),
    color: span?.color ?? node.style.color ?? "#2563eb", link: span?.link ?? "" };
}

/** @param node - Caption snapshot at open. @returns Pending fields and range without mutating the document. */
export function createFlowTextDraft(node: FlowchartNode): FlowTextDraft {
  return { node, ...selection(node, 0, 0), error: "", composing: false };
}

/** @param draft - Current selection. @returns Inherited toggle values before localization. */
function toggles({ node, from, to }: FlowTextDraft) {
  const active = activeSpan(node, from, to);
  return [
    { value: "bold", label: "加粗", pressed: active?.bold ?? node.style.bold ?? false },
    { value: "italic", label: "斜体", pressed: !!active?.italic },
    { value: "underline", label: "下划线", pressed: active?.underline ?? !!active?.link },
    { value: "strike", label: "删除线", pressed: !!active?.strike },
  ] as const;
}

/** @param draft - Current overrides and selection. @param locale - Interface language.
 * @returns Shared toggle items, enablement and selected link. */
export function flowTextControls(draft: FlowTextDraft, locale: string) {
  const { node, from, to, size, composing } = draft;
  const formats = toggles(draft).map(item => ({ ...item, label: flowEditorText(locale, item.label) }));
  const selected = to > from, disabled = !selected || composing;
  return { formats, pressed: formats.filter(item => item.pressed).map(item => item.value), selected, disabled,
    sizeDisabled: disabled || !(Number(size) >= 10 && Number(size) <= 72), activeLink: activeSpan(node, from, to)?.link };
}

/** @param initial - Opening range state. @param publish - Publish a new immutable draft to the rendering framework.
 * @returns Caption-only command handlers. Only save writes to the graph. */
export function bindFlowTextDraft(initial: FlowTextDraft, publish: (draft: FlowTextDraft) => void) {
  let state = initial, input: HTMLTextAreaElement | undefined;
  /** @param change - Updated native range, fields or feedback. */
  function update(change: Partial<FlowTextDraft>): void {
    state = { ...state, ...change };
    publish(state);
  }
  /** @param patch - Overrides or resets on the captured UTF-16 selection. */
  function format(patch: FlowchartTextPatch): void {
    const { from, to, composing, node } = state;
    if (composing || from >= to) return;
    try {
      const field = input;
      const textSpans = applyFlowchartTextFormat(node.text, node.textSpans ?? [], from, to, patch);
      const formatted = { ...node, textSpans };
      update({ node: formatted, ...selection(formatted, from, to), error: "" });
      // WebKit can report a collapsed range on focus. Wait for the controlled field and keep newer edits authoritative.
      queueMicrotask(() => {
        if (!field?.isConnected || state.composing || state.node !== formatted || input !== field) return;
        field.focus({ preventScroll: true });
        field.setSelectionRange(from, to);
        if (state.from !== from || state.to !== to) update(selection(formatted, from, to));
      });
    } catch { update({ error: "请选择一段完整文字" }); }
  }
  return {
    /** @param target - Native caption field that owns the current range. */
    capture(target: HTMLTextAreaElement): void {
      input = target;
      const { selectionStart: from, selectionEnd: to } = target;
      if (state.from !== from || state.to !== to) update(selection(state.node, from, to));
    },
    /** @param values - Uncommitted fields, including pending IME ownership. */
    fields(values: Partial<Pick<FlowTextDraft, "size" | "color" | "link" | "composing">>): void { update(values); },
    /** @param text - Native text replacing a mapped caption. */
    edit(text: string): void {
      try { update({ node: replaceFlowchartText(state.node, text), error: "" }); }
      catch (reason) { update({ error: reason instanceof Error ? reason.message : String(reason) }); }
    },
    /** @param next - Only the changed toggle should affect this selection. */
    toggle(next: readonly string[]): void {
      const item = toggles(state).find(entry => entry.pressed !== next.includes(entry.value));
      if (item) format({ [item.value]: !item.pressed });
    },
    /** Applies the pending caption size. */
    size(): void { if (Number(state.size) >= 10 && Number(state.size) <= 72) format({ fontSize: Number(state.size) }); },
    /** Normalizes the currently chosen text color. */
    color(): void { format({ color: normalizeHexColor(state.color) ?? "#2563eb" }); },
    /** Validates a destination before assigning it to the selected text. */
    link(): void {
      try { format({ link: readFlowchartTextLink(state.link) }); }
      catch { update({ error: "链接仅支持 http、https 或 mailto 地址" }); }
    },
    /** Clears the selected link without changing other formatting. */
    unlink(): void { format({ link: null }); },
    /** Uses the selected caption's existing link and its own browser context. */
    openLink(): void {
      const link = activeSpan(state.node, state.from, state.to)?.link;
      if (link) input?.ownerDocument.defaultView?.open(link, "_blank", "noopener,noreferrer");
    },
    /** Resets local overrides and preserves the inherited node style. */
    clear(): void { format({ bold: null, italic: null, underline: null, strike: null, fontSize: null, color: null, link: null }); },
    /** @param apply - Guarded owner command. @param close - Dismiss only on success. */
    save(apply: (text: string, spans: readonly FlowchartTextSpan[]) => void, close: () => void): void {
      if (state.composing) return;
      try { apply(state.node.text, state.node.textSpans ?? []); close(); }
      catch (reason) { update({ error: reason instanceof Error ? reason.message : String(reason) }); }
    },
  };
}
