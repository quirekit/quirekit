<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { QuireKitCommandListHandle, QuireKitCommandListItem } from "@quirekit/ui/vue";
import { QuireButton, QuireCommandList, QuireIcon, QuireIconButton, QuireInput, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "@quirekit/ui/vue";
import type { AiChatModelDescriptor, AiChatThinkingLevel } from "../types";
import { groupModels } from "./model-groups";

const props = defineProps<{
  /** Host-owned model options. */
  readonly models: readonly AiChatModelDescriptor[];
  /** Currently selected model identity. */
  readonly modelValue: string;
  /** Models kept on top, in order. */
  readonly pinned: readonly string[];
  /** Thinking level of the selected model; absent when it has none to choose. */
  readonly thinkingLevel: AiChatThinkingLevel | undefined;
  /** A running turn keeps its model fixed. */
  readonly disabled: boolean;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Select an existing host-owned model. */
  "update:modelValue": [id: string];
  /** Keep a model on top, or stop doing so. */
  pin: [id: string, pinned: boolean];
  /** Choose the thinking level of the selected model. */
  thinking: [level: AiChatThinkingLevel];
}>();

const zh = computed(() => props.locale === "zh-CN");
const open = ref(false);
/** The first level lists the settings; each opens its own list in place. */
const view = ref<"main" | "models" | "thinking">("main");
const query = ref("");
const draft = ref("");
const composing = ref(false);
// The label exposes its native control even when the component wraps the input.
const searchLabel = ref<HTMLLabelElement>();
const search = computed(() => searchLabel.value?.control ?? undefined);
const submenu = ref<HTMLElement>();
const list = ref<QuireKitCommandListHandle>();
const selected = computed(() => props.models.find(model => model.id === props.modelValue));
const label = computed(() => zh.value ? "选择 AI 模型" : "Select AI model");
const levels = computed(() => [
  { value: "off", label: zh.value ? "不思考" : "Off" },
  { value: "high", label: zh.value ? "深度" : "Deep" },
  { value: "max", label: zh.value ? "最大" : "Max" }
] as const);
const levelName = computed(() => props.thinkingLevel === undefined ? undefined : levels.value.find(level => level.value === props.thinkingLevel)?.label);
const isPinned = computed(() => props.pinned.includes(props.modelValue));
// The shortcut is shown the way the platform writes it.
const shortcut = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ /" : "Ctrl /";

const mainItems = computed<QuireKitCommandListItem[]>(() => [
  { key: "models", label: zh.value ? "模型" : "Model", description: selected.value?.label ?? "", disabled: props.disabled },
  ...(props.thinkingLevel === undefined ? [] : [{ key: "thinking", label: zh.value ? "思考强度" : "Thinking", description: levelName.value ?? "", disabled: props.disabled }]),
  ...(selected.value ? [{ key: "pin", label: isPinned.value ? (zh.value ? "移出常用" : "Remove from favorites") : (zh.value ? "加入常用" : "Add to favorites") }] : [])
]);
const modelItems = computed<QuireKitCommandListItem[]>(() => {
  const needle = query.value.trim().toLowerCase();
  const shown = needle ? props.models.filter(model => `${model.label} ${model.provider}`.toLowerCase().includes(needle)) : props.models;
  return groupModels(shown, needle ? [] : props.pinned).flatMap(group => group.models.map(model => ({
    key: `${group.id}\n${model.id}`, label: model.label, group: group.pinned ? (zh.value ? "常用" : "Favorites") : model.provider,
    checked: model.id === props.modelValue, disabled: props.disabled
  })));
});
const levelItems = computed<QuireKitCommandListItem[]>(() => levels.value.map(level => ({
  key: level.value, label: level.label, checked: level.value === props.thinkingLevel, disabled: props.disabled
})));

// Level the menu opens at; the open watcher runs after the caller, so a caller asking for a level leaves it here.
let opening: "main" | "models" = "main";
watch(open, value => {
  if (!value) return;
  void show(opening);
  opening = "main";
});

defineExpose({
  /** Opens the model list, such as to pick another model after a failed request. */
  open: () => { if (!props.disabled) { opening = "models"; open.value = true; } }
});

/** @returns Native field to focus when a retry opens directly at model selection. */
function initialFocus(): HTMLElement | null {
  return search.value ?? null;
}

/** @param next - Level to show; the model list focuses its search. */
async function show(next: "main" | "models" | "thinking"): Promise<void> {
  const panel = submenu.value?.closest("[data-ai-model-menu]");
  view.value = next;
  composing.value = false;
  draft.value = "";
  query.value = "";
  await nextTick();
  if (!open.value || next !== view.value) return;
  if (next === "models") search.value?.focus();
  else if (next === "main") panel?.querySelector<HTMLElement>('[role="menuitem"][tabindex="0"]')?.focus();
}

/** @param key - First-level row. */
function chooseSetting(key: string): void {
  if (key === "models" || key === "thinking") void show(key);
  else if (key === "pin" && selected.value) emit("pin", selected.value.id, !isPinned.value);
}

/** @param key - Model row key: its group and the model id. */
function chooseModel(key: string): void {
  const id = key.slice(key.indexOf("\n") + 1);
  if (props.disabled || !props.models.some(model => model.id === id)) return;
  emit("update:modelValue", id);
  open.value = false;
}

/** @param key - Thinking level. */
function chooseLevel(key: string): void {
  if (key !== "off" && key !== "high" && key !== "max") return;
  emit("thinking", key);
  open.value = false;
}

/** @param value - Search text, including any uncommitted IME preview. */
function updateSearch(value: string): void {
  draft.value = value;
  if (!composing.value) query.value = value;
}

/** @param event - Final input value, even when the browser sends the last input event later. */
function finishComposition(event: CompositionEvent): void {
  composing.value = false;
  updateSearch((event.target as HTMLInputElement).value);
}

/** @param event - Popover dismissal is captured before the search receives its own keydown. */
function escapeLevel(event: KeyboardEvent): void {
  if (view.value === "main") return;
  event.preventDefault();
  if (!composing.value && !event.isComposing && event.keyCode !== 229) void show("main");
}

/** @param event - Arrow and Enter commands forwarded by the focused search. */
function searchKeydown(event: KeyboardEvent): void {
  if (composing.value || event.isComposing || event.keyCode === 229) return;
  list.value?.handleKeydown(event);
}
</script>

<template>
  <QuirePopoverRoot v-model:open="open" placement="top-end" :initial-focus-el="initialFocus" @escape-key-down="escapeLevel">
    <QuirePopoverTrigger as-child>
      <QuireButton class="qk-ai-chat__model-trigger" @keydown.down.prevent="open = true" size="xs" variant="ghost" :disabled="disabled"
        :aria-label="`${label}: ${selected?.label ?? ''}${levelName ? ` · ${levelName}` : ''}`" :title="`${zh ? '切换模型' : 'Switch model'} ${shortcut}`" data-ai-model-trigger>
        <span class="qk-ai-chat__model-label"><span class="qk-ai-chat__model-name">{{ selected?.label ?? label }}</span><span v-if="levelName" class="qk-ai-chat__model-level">{{ levelName }}</span></span>
        <template #trailing><QuireIcon name="chevronDown" :size="12" /></template>
      </QuireButton>
    </QuirePopoverTrigger>
    <QuirePopoverContent width="min(280px, calc(100vw - 24px))" :show-arrow="false" border="subtle" padding="none" data-ai-model-menu>
      <QuireCommandList v-if="view === 'main'" :label="label" :items="mainItems" @select="chooseSetting">
        <template #leading="{ item }"><QuireIcon :name="item.key === 'models' ? 'bot' : item.key === 'thinking' ? 'lightbulb' : 'star'" :size="16" /></template>
        <template #trailing="{ item }"><QuireIcon v-if="item.key !== 'pin'" name="chevronRight" :size="16" /></template>
      </QuireCommandList>

      <div v-else ref="submenu" class="qk-ai-models">
        <div class="qk-ai-models__head">
          <QuireIconButton :label="zh ? '返回' : 'Back'" size="sm" variant="ghost" @click="show('main')"><QuireIcon name="chevronLeft" /></QuireIconButton>
          <label v-if="view === 'models'" ref="searchLabel" class="qk-ai-models__search">
            <QuireInput type="search" size="sm" width="100%" :model-value="draft" :placeholder="zh ? '搜索模型…' : 'Search models…'"
              :aria-label="zh ? '搜索模型' : 'Search models'" autocomplete="off" spellcheck="false"
              @update:model-value="updateSearch" @compositionstart="composing = true" @compositionend="finishComposition"
              @keydown="searchKeydown" />
          </label>
          <span v-else class="qk-ai-models__title">{{ zh ? '思考强度' : 'Thinking' }}</span>
        </div>
        <div class="qk-ai-models__scroll">
          <QuireCommandList v-if="view === 'models'" ref="list" :label="label" :items="modelItems" :focus-owner="search" @select="chooseModel" />
          <QuireCommandList v-else :label="zh ? '思考强度' : 'Thinking level'" :items="levelItems" @select="chooseLevel" />
          <p v-if="view === 'models' && !modelItems.length" class="qk-ai-models__empty">{{ zh ? '没有匹配的模型' : 'No matching models' }}</p>
        </div>
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
