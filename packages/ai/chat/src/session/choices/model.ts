import type { AiChatLocale, AiChatModelDescriptor, AiChatThinkingLevel } from "../../types";
import { groupModels } from "./model-groups";

/**
 * @param props - Current model selection and preferences.
 * @param query - User-entered filter.
 * @returns The shared model, favorites and thinking-level menus.
 */
export function chatModelChoices(props: {
  locale: AiChatLocale; models: readonly AiChatModelDescriptor[]; modelValue: string;
  pinned: readonly string[]; disabled: boolean; thinkingLevel?: AiChatThinkingLevel | undefined;
}, query: string) {
  const zh = props.locale === "zh-CN";
  const selected = props.models.find(model => model.id === props.modelValue);
  const label = zh ? "选择 AI 模型" : "Select AI model";
  const levels = [
    { value: "off", label: zh ? "不思考" : "Off" },
    { value: "high", label: zh ? "深度" : "Deep" },
    { value: "max", label: zh ? "最大" : "Max" }
  ] as const;
  const levelName = props.thinkingLevel === undefined ? undefined : levels.find(level => level.value === props.thinkingLevel)?.label;
  const isPinned = props.pinned.includes(props.modelValue);
  // The shortcut is shown the way the platform writes it.
  const shortcut = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ /" : "Ctrl /";

  const mainItems = [
    { key: "models", label: zh ? "模型" : "Model", description: selected?.label ?? "", disabled: props.disabled },
    ...(props.thinkingLevel === undefined ? [] : [{ key: "thinking", label: zh ? "思考强度" : "Thinking", description: levelName ?? "", disabled: props.disabled }]),
    ...(selected ? [{ key: "pin", label: isPinned ? (zh ? "移出常用" : "Remove from favorites") : (zh ? "加入常用" : "Add to favorites") }] : [])
  ];

  const needle = query.trim().toLowerCase();
  const shown = needle ? props.models.filter(model => `${model.label} ${model.provider}`.toLowerCase().includes(needle)) : props.models;
  const modelItems = groupModels(shown, needle ? [] : props.pinned).flatMap(group => group.models.map(model => ({
      key: `${group.id}\n${model.id}`, label: model.label, group: group.pinned ? (zh ? "常用" : "Favorites") : model.provider,
      checked: model.id === props.modelValue, disabled: props.disabled
    })));
  const levelItems = levels.map(level => ({
    key: level.value, label: level.label, checked: level.value === props.thinkingLevel, disabled: props.disabled
  }));

  const text = {
    label: label + ": " + (selected?.label ?? "") + (levelName ? " · " + levelName : ""),
    title: (zh ? "切换模型 " : "Switch model ") + shortcut,
    search: zh ? "搜索模型" : "Search models",
    back: zh ? "返回" : "Back",
    thinking: zh ? "思考强度" : "Thinking",
    level: zh ? "思考强度" : "Thinking level",
    empty: zh ? "没有匹配的模型" : "No matching models",
  };

  /** @param key - A visible, grouped command. @returns Its model only while this choice is still offered. */
  function modelFor(key: string) {
    if (!modelItems.some(item => item.key === key && !item.disabled)) return;
    return key.slice(key.indexOf("\n") + 1);
  }
  /** @param key - A visible thinking level. @returns Its persisted identity if allowed. */
  function levelFor(key: string) {
    return levelItems.find(item => item.key === key && !item.disabled)?.key;
  }

  return { selected, label, levelName, isPinned, shortcut, mainItems, modelItems, levelItems, text, modelFor, levelFor };
}

/**
 * @param draft - Display text, including uncommitted IME candidates.
 * @param query - Committed text used to filter available choices.
 * @returns The model picker's input, composition and keyboard policy.
 */
export function createChatModelSearch(draft: (value: string) => void, query: (value: string) => void) {
  let composing = false;
  /** @param value - Current input text. */
  function input(value: string) {
    draft(value);
    if (!composing) query(value);
  }
  /** @param value - Committed input or an empty string when navigating between levels. */
  function finish(value: string) {
    composing = false;
    input(value);
  }
  /** @param event - Native key, including browser IME sentinels. @returns Whether the menu can consume this key. */
  function accepts(event: KeyboardEvent) {
    return !composing && !event.isComposing && event.keyCode !== 229;
  }
  return { input, finish, accepts, begin: () => { composing = true; } };
}
