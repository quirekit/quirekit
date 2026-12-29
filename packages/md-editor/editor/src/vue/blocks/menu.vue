<script setup lang="ts">
import { MOBILE_PRESENTATION_QUERY } from "../../presentation/mobile/query";
import { computed, ref } from "vue";
import { QuireTaskPanel, QuireActionDirectory, QuireMenu, QuireMenuItem, QuireMenuSubmenu, QuireMenuSeparator, QuireIcon } from "@quirekit/ui/vue";
import type { SourceBlockControls, SourceBlockSide } from "@quirekit/msfe-core";
import type { MdEditorLocale } from "../types";
import { isMdInsertionSide, mdInsertionSides, blockActions, applyMdBlockAction } from "../../workspace/blocks/menu";
import { blockLabels } from "./labels";
import InsertList from "./insertion/list.vue";
import { useMdOverlayTarget } from "../overlays/context";
import Format from "./format.vue";
import HighlightColors from "./highlight/menu.vue";
import { mobileActionDirectory } from "../mobile/catalog";
import { blockInsertionItems } from "./insertion/catalog";
const props = defineProps<{
  /** Exact block intent, pinned until dismissal or document change. */ controls: SourceBlockControls;
  /** Product language. */ locale: MdEditorLocale;
  /** Host contact capability. */ mentions: boolean;
}>();
const emit = defineEmits<{ /** Dismiss the owned menu. */ close: [];
  /** Open a deferred parameter editor without mutating source. */ insert: [side: SourceBlockSide, value: string];
}>();
const portal = useMdOverlayTarget();
const mobile = !!props.controls.editor.element.ownerDocument.defaultView?.matchMedia(MOBILE_PRESENTATION_QUERY).matches;
const page = ref<SourceBlockSide | "">("");
const handoff = ref(false);
const text = computed(() => blockLabels(props.locale));
const error = ref("");
const entries = computed(() => blockActions(props.controls, props.locale));
const actions = computed(() => page.value ? mobileActionDirectory(blockInsertionItems(props.controls.editor, props.locale, props.mentions)) : entries.value);
/** @param value - Guarded source action. @param side - Requested insertion boundary. */
async function apply(value: string, side?: SourceBlockSide): Promise<void> {
  if (isMdInsertionSide(value)) { page.value = value; return; }
  const result = await applyMdBlockAction(props.controls, props.locale, value, side);
  if (result === "insert" && side) { handoff.value = true; emit("insert", side, value); emit("close"); }
  else if (result === "close") { emit("close"); props.controls.focus(); }
  else if (result === "stale" || result === "failed") error.value = text.value[result];
}
</script>
<template>
  <QuireTaskPanel v-if="mobile" :open="true" :title="page ? text[page] : text.menu" presentation="bottom" :anchor-el="() => controls.editor.element" :restore-focus="!handoff" :final-focus-el="() => controls.editor.element.querySelector('[contenteditable=true]')" :portal-target="portal ?? 'body'" :can-go-back="!!page" @back="page = ''" @update:open="!$event && emit('close')">
    <Format v-if="!page" :controls="controls" :locale="locale" :divider="false" @close="emit('close')" />
    <HighlightColors v-if="!page" :controls="controls" :locale="locale" inline @close="emit('close')" />
    <QuireActionDirectory :actions="actions" :layout="page ? 'grid' : 'list'" @activate="apply($event, page || undefined)" />
    <p v-if="error" role="status">{{ error }}</p>
  </QuireTaskPanel>
  <QuireMenu v-else :portal-target="portal ?? 'body'" :open="true" :anchor-point="{ x: Math.max(8, controls.rect.left - 36), y: controls.rect.top + 28 }" placement="left-start" width="232px"
    :aria-label="text.menu" initial-focus="menu" :close-on-select="false" :lang="locale" data-md-block-menu @update:open="!$event && emit('close')">
    <Format :controls="controls" :locale="locale" @close="emit('close')" />
    <HighlightColors :controls="controls" :locale="locale" @close="emit('close')" />
    <QuireMenuSubmenu v-for="{ side, icon } in mdInsertionSides" :key="side" width="224px">
      <template #leading><QuireIcon :name="icon" /></template>
      <template #trigger>{{ text[side] }}</template>
      <InsertList :target="{ controls, side }" :locale="locale" :mentions="mentions" @select="apply($event, side)" />
    </QuireMenuSubmenu>
    <template v-for="entry in entries.slice(2)" :key="entry.value">
      <QuireMenuSeparator v-if="entry.value === 'up' || entry.value === 'cut'" />
      <QuireMenuItem :value="entry.value" :tone="entry.danger ? 'danger' : 'neutral'" :disabled="entry.disabled ?? false" @select="apply(entry.value)">
        <template #leading><QuireIcon :name="entry.icon" /></template>{{ entry.label }}
      </QuireMenuItem>
    </template>
    <p v-if="error" role="status" class="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{{ error }}</p>
  </QuireMenu>
</template>
