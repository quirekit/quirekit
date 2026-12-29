<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { QuireMenu, QuireMenuItems, QuireMenuSubmenu, QuireMenuItem, QuireMenuSeparator, QuireIcon,
  QuireToolbarDisclosure, QuireEmojiPicker, QuireCalendar, QuireButton, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { QuireKitEmojiItem } from "@quirekit/ui";
import { restoreMdInput } from "../../workspace/view";
import { createMdDesktopInsertion, mdRecentEmoji, mdToday } from "../../workspace/blocks/menu-insertion";
import type { MdToolbarContext } from "./types";
import { mdEditorMessages } from "../messages";
import MentionPicker from "../mentions/picker.vue";
import { useMdOverlayTarget } from "../overlays/context";
import type { SourceBlockSide } from "@quirekit/msfe-core";
import InsertList from "../blocks/insertion/list.vue";
const portal = useMdOverlayTarget();

const props = defineProps<{
  /** Retained product source intent, public open state and execution bridge. */ scope: QuireKitToolbarRendererScope;
}>();
const context = computed(() => props.scope.context as MdToolbarContext);
const text = computed(() => mdEditorMessages[context.value.locale]);
const menu = shallowRef<ReturnType<typeof createMdDesktopInsertion>>(), handoff = ref(false);
const model = computed(() => {
  if (!props.scope.expanded) return;
  void context.value.state;
  return menu.value?.project(context.value.locale);
});
const recent = ref<string[]>([]), error = ref("");
watch([() => props.scope.expanded, () => context.value.anchor], ([open, anchor]) => {
  menu.value?.release();
  menu.value = open ? createMdDesktopInsertion(context.value.editor, anchor) : undefined;
  error.value = "";
  if (open) handoff.value = false;
}, { immediate: true });
onBeforeUnmount(() => menu.value?.release());
/** @param side - Explicit boundary beside the captured block. @param value - Installed insertion capability. */
function insertAdjacent(side: SourceBlockSide, value: string): void {
  const result = menu.value?.beside(side, value, context.value.locale);
  if (!result) error.value = text.value.conflict;
  else if (result === true) done();
  else {
    handoff.value = true;
    context.value.insert(result); props.scope.setExpanded(false);
  }
}
/** @param action - Existing block/dialog intent; the toolbar routes it exactly once. */
function select(action: string): void { props.scope.execute(action); props.scope.setExpanded(false); }
/** End a completed insertion and restore the captured editor's focus after the public menu closes. */
function done(): void { props.scope.setExpanded(false); restoreMdInput(context.value.editor); }
/** @param item - Unicode value from the generic picker. */
function emoji(item: QuireKitEmojiItem): void {
  if (!menu.value?.commit("emoji", item.value)) { error.value = text.value.conflict; return; }
  recent.value = mdRecentEmoji(recent.value, item.value); done();
}
/** @param value - Public calendar ISO value; no locale or time-zone conversion is persisted. */
function date(value: string | readonly string[] | null): void {
  if (typeof value !== "string") return;
  if (!menu.value?.commit("date", value)) { error.value = text.value.conflict; return; }
  done();
}
</script>
<template>
  <QuireMenu :portal-target="portal ?? 'body'" :open="scope.expanded" :aria-label="scope.item.label" width="264px" :close-on-select="false" :restore-focus="!handoff" @update:open="scope.setExpanded($event === true)">
    <template #trigger>
      <QuireToolbarDisclosure :toggle-on-click="false" :label="scope.item.label" :text="scope.item.label" indicator popup="menu"
        :expanded="scope.expanded" :disabled="scope.disabled" @update:expanded="scope.setExpanded">
        <QuireIcon name="insert" />
      </QuireToolbarDisclosure>
    </template>
    <p v-if="model?.hint" role="status" class="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{{ model.hint }}</p>
    <template v-if="model && (model.targets.before || model.targets.after)">
      <QuireMenuSubmenu v-for="side in (['before', 'after'] as const)" :key="side" width="224px">
        <template #leading><QuireIcon :name="side === 'before' ? 'moveUp' : 'moveDown'" /></template>
        <template #trigger>{{ model.labels[side] }}</template>
        <InsertList v-if="model.targets[side]" :target="model.targets[side]!" :locale="context.locale" :mentions="!!context.mentions" @select="insertAdjacent(side, $event)" />
      </QuireMenuSubmenu>
      <QuireMenuSeparator />
    </template>
    <QuireMenuItems :items="model?.common ?? []" @select="select" />
    <QuireMenuSubmenu width="auto" :content-props="{ 'aria-label': text.date }">
      <template #trigger>{{ text.date }}</template><template #leading><QuireIcon name="calendarDays" /></template>
      <div @keydown.stop><QuireCalendar :label="text.date" density="compact" @update:model-value="date">
        <template #footer><QuireButton variant="ghost" size="sm" @click="date(mdToday())">{{ text.today }}</QuireButton></template>
      </QuireCalendar></div>
    </QuireMenuSubmenu>
    <QuireMenuSubmenu width="auto" :content-props="{ 'aria-label': text.emoji }">
      <template #trigger>{{ text.emoji }}</template><template #leading><QuireIcon name="smile" /></template>
      <QuireEmojiPicker :recent="recent" autofocus @select="emoji" />
    </QuireMenuSubmenu>
    <QuireMenuSubmenu v-if="context.mentions" width="auto" :content-props="{ 'aria-label': text.mention }">
      <template #trigger>{{ text.mention }}</template><template #leading><QuireIcon name="atSign" /></template>
      <MentionPicker v-if="context.anchor" :editor="context.editor" :anchor="context.anchor" :source="context.mentions" :locale="context.locale" @inserted="done" />
    </QuireMenuSubmenu>
    <QuireMenuItem v-else value="mention" disabled :title="text.mentionUnavailable"><template #leading><QuireIcon name="atSign" /></template>{{ text.mention }}</QuireMenuItem>
    <QuireMenuItems :items="model?.rest ?? []" @select="select" />
    <p v-if="error" role="alert" class="px-qk-surface text-qk-helper">{{ error }}</p>
  </QuireMenu>
</template>
