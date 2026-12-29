<script setup lang="ts">
import { computed } from "vue";
import { bindSessionTab } from "./session";
import { QuireToolbar } from "@quirekit/ui/vue";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "@quirekit/ui";
import type { ResolvedClassicEditorCommandBarGroup } from "../command-bar";
import { createClassicToolbarConfiguration } from "./configuration";
import { classicToolbarRenderers } from "./renderers";
import { arrangeClassicRibbon } from "./layout/arrange";
import { classicRibbonControls } from "./layout/controls";
import { retainClassicToolbarEntries } from "./projection/entries";
import { sameClassicToolbarMetadata } from "./projection/metadata";
import type { ClassicEditorRibbonLayoutContribution } from "../../../types";
import type { ClassicToolbarContext } from "./types";

const props = defineProps<{
  /** Stable plugin placement, including empty tabs. */
  tabId: string;
  /** Groups in this tab's registry order. */
  groups: readonly ResolvedClassicEditorCommandBarGroup[];
  /** Current tab visibility, independent of retained DOM lifecycle. */
  active: boolean;
  /** An open feature popup continues presenting when its tab is hidden. */
  open: boolean;
  /** Stable instance adapter whose context remains live. */
  adapter: ClassicToolbarContext;
  /** Current accessible task label. */
  label: string;
  /** Desktop order of the tab; without one, controls follow their groups. */
  layout?: ClassicEditorRibbonLayoutContribution | undefined;
  /** Whether the editor shows its file menu. */
  fileMenu?: boolean | undefined;
  /** Touch presentation supplied by the instance-container layout. */
  mobile?: boolean | undefined;
}>();
const emit = defineEmits<{
  /** Current command intent delegated to the canonical runtime. */
  execute: [event: QuireKitToolbarExecuteEvent];
  /** Existing controlled or local popup transition. */
  openChange: [event: QuireKitToolbarOpenChangeEvent];
}>();
let previous: readonly QuireKitToolbarEntry[] = [];
let arranged: readonly QuireKitToolbarEntry[] = [];
const named = computed(() => props.layout && classicRibbonControls(props.layout.layout));
/** @param group - Compound menu. @returns Whether the layout places its commands one by one. */
function separate(group: ResolvedClassicEditorCommandBarGroup): boolean {
  return group.items.some(item => named.value?.has(props.layout?.identify?.(item.id) ?? item.id));
}
const items = computed(() => {
  // Retain visited controls and their drafts; an unvisited tab starts with no inline DOM.
  if (!props.active && !props.open && !props.groups.some(group => props.adapter.menus.get(group.id)?.isVisible())) return previous;
  previous = retainClassicToolbarEntries(previous,
    createClassicToolbarConfiguration(props.groups, props.adapter, previous, props.active, separate), sameClassicToolbarMetadata);
  return previous;
});
const toolbar = computed(() => bindSessionTab(props.adapter, props.tabId, items.value));
const entries = computed(() => {
  const { items: bound } = toolbar.value;
  if (!props.layout) return bound;
  const locale = props.adapter.model.context?.locale ?? props.adapter.model.locale;
  arranged = retainClassicToolbarEntries(arranged,
    arrangeClassicRibbon(bound, props.layout.layout, { locale, fileMenu: props.fileMenu, identify: props.layout.identify }), sameClassicToolbarMetadata);
  return arranged;
});
/** @param event - Product toolbar event before dispatch to built-in controls. */
function execute(event: QuireKitToolbarExecuteEvent): void {
  const editor = props.adapter.model.context?.editor;
  if (editor) void toolbar.value.execute(editor, event.value, () => emit("execute", event));
}
</script>

<template>
  <QuireToolbar :label="label" :mode="mobile ? 'mobile' : 'desktop'" variant="outlined" preserve-focus align="center" :overflow="mobile ? 'collapse' : 'menu'"
    :items="entries" :renderers="classicToolbarRenderers" :context="adapter"
    class="qk-classic-editor__ribbon-panel" @execute="execute" @open-change="emit('openChange', $event)" />
</template>
