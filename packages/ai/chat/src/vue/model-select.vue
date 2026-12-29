<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { QuireKitCommandListHandle } from "@quirekit/ui/vue";
import { QuireButton, QuireCommandList, QuireIcon, QuireIconButton, QuireInput, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "@quirekit/ui/vue";
import type { AiChatModelDescriptor, AiChatThinkingLevel } from "../types";
import { chatModelChoices, createChatModelSearch } from "../session/choices/model";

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

const open = ref(false);
/** The first level lists the settings; each opens its own list in place. */
const view = ref<"main" | "models" | "thinking">("main");
const query = ref("");
const draft = ref("");
const filter = createChatModelSearch(value => { draft.value = value; }, value => { query.value = value; });
// The label exposes its native control even when the component wraps the input.
const searchLabel = ref<HTMLLabelElement>();
const search = computed(() => searchLabel.value?.control ?? undefined);
const submenu = ref<HTMLElement>();
const list = ref<QuireKitCommandListHandle>();
const menu = computed(() => chatModelChoices(props, query.value));
const selected = computed(() => menu.value.selected);
const label = computed(() => menu.value.label);
const levelName = computed(() => menu.value.levelName);
const isPinned = computed(() => menu.value.isPinned);
const text = computed(() => menu.value.text);
const mainItems = computed(() => menu.value.mainItems);
const modelItems = computed(() => menu.value.modelItems);
const levelItems = computed(() => menu.value.levelItems);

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
  filter.finish("");
  await nextTick();
  if (!open.value || next !== view.value) return;
  if (next === "models") search.value?.focus();
  else if (next === "thinking") submenu.value?.querySelector<HTMLElement>('[role="menuitemradio"][tabindex="0"]')?.focus();
  else if (next === "main") panel?.querySelector<HTMLElement>('[role="menuitem"][tabindex="0"]')?.focus();
}

/** @param key - First-level row. */
function chooseSetting(key: string): void {
  if (key === "models" || key === "thinking") void show(key);
  else if (key === "pin" && selected.value) emit("pin", selected.value.id, !isPinned.value);
}

/** @param key - Model row key: its group and the model id. */
function chooseModel(key: string): void {
  const id = menu.value.modelFor(key);
  if (id === undefined) return;
  emit("update:modelValue", id);
  open.value = false;
}

/** @param key - Thinking level. */
function chooseLevel(key: string): void {
  const level = menu.value.levelFor(key);
  if (level === undefined) return;
  emit("thinking", level);
  open.value = false;
}

/** @param event - Final input value, even when the browser sends the last input event later. */
function finishComposition(event: CompositionEvent): void {
  filter.finish((event.target as HTMLInputElement).value);
}

/** @param event - Popover dismissal is captured before the search receives its own keydown. */
function escapeLevel(event: KeyboardEvent): void {
  if (view.value === "main") return;
  event.preventDefault();
  if (filter.accepts(event)) void show("main");
}

/** @param event - Arrow and Enter commands forwarded by the focused search. */
function searchKeydown(event: KeyboardEvent): void {
  if (filter.accepts(event)) list.value?.handleKeydown(event);
}
</script>

<template>
  <QuirePopoverRoot v-model:open="open" placement="top-end" :initial-focus-el="initialFocus" @escape-key-down="escapeLevel">
    <QuirePopoverTrigger as-child>
      <QuireButton class="qk-ai-chat__model-trigger" @keydown.down.prevent="open = true" size="xs" variant="ghost" :disabled="disabled"
        :aria-label="text.label" :title="text.title" data-ai-model-trigger>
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
          <QuireIconButton :label="text.back" size="sm" variant="ghost" @click="show('main')"><QuireIcon name="chevronLeft" /></QuireIconButton>
          <label v-if="view === 'models'" ref="searchLabel" class="qk-ai-models__search">
            <QuireInput type="search" size="sm" width="100%" :model-value="draft" :placeholder="text.search + '…'"
              :aria-label="text.search" autocomplete="off" spellcheck="false"
              @update:model-value="filter.input" @compositionstart="filter.begin" @compositionend="finishComposition"
              @keydown="searchKeydown" />
          </label>
          <span v-else class="qk-ai-models__title">{{ text.thinking }}</span>
        </div>
        <div class="qk-ai-models__scroll">
          <QuireCommandList v-if="view === 'models'" ref="list" :label="label" :items="modelItems" :focus-owner="search" @select="chooseModel" />
          <QuireCommandList v-else :label="text.level" :items="levelItems" @select="chooseLevel" />
          <p v-if="view === 'models' && !modelItems.length" class="qk-ai-models__empty">{{ text.empty }}</p>
        </div>
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
