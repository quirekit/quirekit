<script setup lang="ts">
import { computed, watch } from "vue";
import { toolbarPopupContent } from "../../../components/toolbar/presentation/popup";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "../../../components/toolbar/types";
import type { QuireKitToolbarRendererScope, QuireKitToolbarRenderers } from "../items/types";
import QuirePopoverContent from "../../popover/content.vue";
import PopupBody from "../items/popup-body.vue";
import QuireToolbar from "../toolbar.vue";
import { useToolbarEntry } from "../items/use-entry";

/** The panel of a control whose trigger is a menu row, placed by the menu's own trigger. */
const props = defineProps<{
  /** Control behind the row. */
  item: QuireKitToolbarEntry;
  /** Its identity path, as in the row. */
  path: readonly string[];
  /** Requested visibility. */
  open: boolean;
  /** Host context delivered unchanged. */
  context: unknown;
  /** Named application renderers. */
  renderers: QuireKitToolbarRenderers;
}>();
defineSlots<{
  /** Custom control fallback. */
  item?: (scope: QuireKitToolbarRendererScope) => unknown;
  /** Custom popup fallback. */
  content?: (scope: QuireKitToolbarRendererScope) => unknown;
}>();
const emit = defineEmits<{
  /** The host or the panel ended the task. */
  close: [];
  /** Accepted command request. */
  execute: [event: QuireKitToolbarExecuteEvent];
  /** Popup state request. */
  openChange: [event: QuireKitToolbarOpenChangeEvent];
}>();
const { expanded, setExpanded, scope } = useToolbarEntry(
  () => ({ item: props.item, path: props.path, disabled: false, context: props.context }),
  event => emit("execute", event), event => emit("openChange", event)
);
// A custom control without a separate body keeps its own presentation inside the panel.
const control = computed(() => props.item.kind === "custom" && !props.item.contentRenderer);
watch(() => props.open, open => setExpanded(open), { immediate: true });
watch(expanded, value => { if (!value) emit("close"); });

/** @param event - Event of the lone control. @returns The same event under the row's path. */
function located<T extends QuireKitToolbarExecuteEvent | QuireKitToolbarOpenChangeEvent>(event: T): T {
  return { ...event, path: [...props.path.slice(0, -1), ...event.path] };
}
</script>
<template>
  <QuirePopoverContent v-if="control" v-bind="toolbarPopupContent(item).content" :aria-label="item.label" :show-arrow="false" class="qk-toolbar__overflow-popover">
    <div v-if="expanded">
      <QuireToolbar :label="item.label" :items="[item]" :context="context" :renderers="renderers" overflow="visible" align="start"
        class="qk-toolbar--overflow-panel" @execute="emit('execute', located($event))" @open-change="emit('openChange', located($event))">
        <template v-if="$slots.item" #item="inner"><slot name="item" v-bind="inner" /></template>
        <template v-if="$slots.content" #content="inner"><slot name="content" v-bind="inner" /></template>
      </QuireToolbar>
    </div>
  </QuirePopoverContent>
  <PopupBody v-else :scope="scope" :renderers="renderers">
    <template v-if="$slots.content" #content="inner"><slot name="content" v-bind="inner" /></template>
  </PopupBody>
</template>
