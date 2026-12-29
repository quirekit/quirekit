import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { chatModelChoices, createChatModelSearch } from "@quirekit/ai-chat/session";
import { QuireButton, QuireCommandList, QuireIcon, QuireIconButton, QuireInput, QuirePopoverContent,
  QuirePopoverRoot, QuirePopoverTrigger, useQuireKitLocale } from "@quirekit/ui-react";
import type { AiChatModelSelectProps } from "../types";

const noPins: readonly string[] = [];

/** @param props - The workspace's models and persisted preferences. @returns A grouped, searchable model menu. */
export function AiChatModelSelect({menuRef, models, value, onChange, disabled = false, pinned = noPins, thinkingLevel, onPin, onThinking}: AiChatModelSelectProps) {
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<ComponentRef<typeof QuireCommandList>>(null);
  const [field, attach] = useState<HTMLInputElement | null>(null);
  const locale = useQuireKitLocale().startsWith("en") ? "en" : "zh-CN";
  const [view, select] = useState<"main" | "models" | "thinking">("main");
  const [open, show] = useState(false);
  const [query, search] = useState(""), [draft, update] = useState("");
  const [filter] = useState(() => createChatModelSearch(update, search));
  const { selected, label, levelName, isPinned, text, mainItems, modelItems, levelItems, modelFor, levelFor } =
    useMemo(() => chatModelChoices({ locale, models, pinned, thinkingLevel, disabled, modelValue: value }, query),
      [locale, models, pinned, thinkingLevel, disabled, value, query]);

  /** @param next - Root or one of its two submenus. */
  function navigate(next: typeof view) {
    select(next);
    filter.finish("");
    show(true);
  }
  useImperativeHandle(menuRef, () => ({
    open() { if (!disabled) navigate("models"); }
  }), [disabled, filter]);
  useLayoutEffect(() => {
    if (!open) return;
    if (view === "models") field?.focus();
    else menu.current?.querySelector<HTMLElement>('[role^="menuitem"][tabindex="0"]')?.focus();
  }, [view, open, field]);

  return <QuirePopoverRoot initialFocusEl={() => field} open={open} placement="top-end"
    onOpenChange={visible => { if (visible) navigate("main"); else show(false); }}
    onEscapeKeyDown={event => {
      if (view === "main") return;
      event.preventDefault();
      if (filter.accepts(event)) navigate("main");
    }}>
    <QuirePopoverTrigger asChild>
      <QuireButton className="qk-ai-chat__model-trigger" size="xs" variant="ghost" disabled={disabled}
        onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); navigate("main"); } }}
        aria-label={text.label} title={text.title} data-ai-model-trigger trailing={<QuireIcon name="chevronDown" size={12}/>}>
        <span className="qk-ai-chat__model-label"><span className="qk-ai-chat__model-name">{selected?.label ?? label}</span>
          {levelName && <span className="qk-ai-chat__model-level">{levelName}</span>}</span>
      </QuireButton>
    </QuirePopoverTrigger>
    <QuirePopoverContent ref={menu} width="min(280px, calc(100vw - 24px))" showArrow={false} border="subtle" padding="none" data-ai-model-menu>
      {view === "main" ? <QuireCommandList label={label} items={mainItems.filter(item => item.key !== "pin" || onPin)} onSelect={key => {
        if (key === "models" || key === "thinking") navigate(key);
        else if (key === "pin" && selected) onPin?.(selected.id, !isPinned);
      }} renderLeading={({item}) => <QuireIcon name={item.key === "models" ? "bot" : item.key === "thinking" ? "lightbulb" : "star"} size={16}/>}
        renderTrailing={({item}) => item.key !== "pin" && <QuireIcon name="chevronRight" size={16}/>}/>
        : <div className="qk-ai-models">
          <div className="qk-ai-models__head">
            <QuireIconButton label={text.back} size="sm" variant="ghost" onClick={() => navigate("main")}><QuireIcon name="chevronLeft"/></QuireIconButton>
            {view === "models" ? <label className="qk-ai-models__search">
              <QuireInput ref={attach} type="search" size="sm" width="100%" value={draft} onValueChange={filter.input}
                aria-label={text.search} placeholder={text.search + "…"} autoComplete="off" spellCheck={false}
                onCompositionStart={filter.begin} onCompositionEnd={event => filter.finish(event.currentTarget.value)}
                onKeyDown={event => { if (filter.accepts(event.nativeEvent)) list.current?.handleKeydown(event.nativeEvent); }}/>
            </label> : <span className="qk-ai-models__title">{text.thinking}</span>}
          </div>
          <div className="qk-ai-models__scroll">
            {view === "models" ? <QuireCommandList label={label} items={modelItems} ref={list} focusOwner={field ?? undefined} onSelect={key => {
              const id = modelFor(key);
              if (id !== undefined) { onChange(id); show(false); }
            }}/> : <QuireCommandList label={text.level} items={levelItems} onSelect={key => {
              const level = levelFor(key);
              if (level !== undefined) { onThinking?.(level); show(false); }
            }}/>}
            {view === "models" && !modelItems.length && <p className="qk-ai-models__empty">{text.empty}</p>}
          </div>
        </div>}
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}
