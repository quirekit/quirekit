<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
import { quireKitEditorIconData } from "../../../components/icon/catalog";
import { toolbarMoreEntries } from "../../../components/toolbar/more/partition";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "../../../components/toolbar/types";
import type { QuireKitToolbarRendererScope, QuireKitToolbarRenderers } from "../items/types";
import QuireIcon from "../../icon/icon.vue";
import QuireToolbarDisclosure from "../toolbar-disclosure.vue";
import QuireToolbarSeparator from "../toolbar-separator.vue";
import ControlMenu from "./menu.vue";

/** The labelled menu at the end of the row. */
const props = defineProps<{
  /** Visible and accessible name. */
  label: string;
  /** Controls the width pushed out of the row. */
  collapsed: readonly QuireKitToolbarEntry[];
  /** Controls that always sit here. */
  fixed: readonly QuireKitToolbarEntry[];
  /** Whether the row before it shows any control. */
  separated: boolean;
  /** Host context delivered unchanged. */
  context?: unknown;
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
  /** Intent identical to the control's own. */
  execute: [event: QuireKitToolbarExecuteEvent];
  /** Popup state request of a control opened from the menu. */
  openChange: [event: QuireKitToolbarOpenChangeEvent];
  /** The menu or a panel opened from it became visible, or both are closed. */
  panelOpenChange: [open: boolean, trigger: HTMLElement | null];
}>();
const open = ref(false);
const unit = shallowRef<HTMLElement | null>(null);
const entries = computed(() => toolbarMoreEntries(props.collapsed, props.fixed));
</script>
<template>
  <div ref="unit" class="qk-toolbar__unit" data-qk-toolbar-more>
    <QuireToolbarSeparator v-if="separated" />
    <ControlMenu v-model:open="open" :label="label" :items="entries" :context="context" :renderers="renderers"
      @active-change="emit('panelOpenChange', $event, unit?.querySelector('button') ?? null)"
      @execute="emit('execute', $event)" @open-change="emit('openChange', $event)">
      <template #trigger>
        <QuireToolbarDisclosure :label="label" :text="label" :tooltip="false" :toggle-on-click="false" :expanded="open" @update:expanded="open = $event">
          <template #indicator><QuireIcon :data="quireKitEditorIconData.chevronDown" /></template>
        </QuireToolbarDisclosure>
      </template>
      <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template>
      <template v-if="$slots.content" #content="scope"><slot name="content" v-bind="scope" /></template>
    </ControlMenu>
  </div>
</template>
