<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from "vue";
import { mdBlockRail, mdBlockDragCursor, pinMdBlockMenu } from "../../workspace/blocks/rail";
import { QuireBlockHandle, QuireIcon, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import type { SourceBlockControls } from "@quirekit/msfe-core";
import type { MdBlockInsertionRequest } from "./insertion/types";
import type { MdEditorLocale } from "../types";
import { blockLabels } from "./labels";
import Menu from "./menu.vue";
import { useMdDocumentLayer } from "../overlays/context";
import "./styles.css";
const props = defineProps<{
  /** Current bounded hover/drag projection. */ controls: SourceBlockControls;
  /** Whether this block owns a menu. */ open: boolean;
  /** Product locale. */ locale: MdEditorLocale;
  /** Host contact capability. */ mentions: boolean;
}>();
const emit = defineEmits<{ /** Open or dismiss the captured block's menu. */ "update:open": [open: boolean];
  /** Deferred adjacent insertion. */ insert: [request: MdBlockInsertionRequest];
}>();
const text = computed(() => blockLabels(props.locale)), layer = useMdDocumentLayer();
const rail = computed(() => mdBlockRail(props.controls, layer.value));
let releaseCursor: (() => void) | undefined;
watch(() => props.controls.dragging, () => {
  releaseCursor?.();
  releaseCursor = mdBlockDragCursor(props.controls);
}, { immediate: true });
onBeforeUnmount(() => releaseCursor?.());
/** @param open - Explicit host menu state; the menu stays closed while an input method composes. */
function menu(open: boolean): void {
  if (!pinMdBlockMenu(props.controls, open)) return;
  emit("update:open", open); if (!open) props.controls.focus();
}
</script>
<template>
  <div data-md-block-controls data-qk-not-prose>
    <div v-if="open || controls.dragging" class="md-block-selection" :style="rail.frame" />
    <div v-if="!controls.dragging" class="md-block-rail" :data-menu-open="open" :style="rail.position">
      <QuireTooltipRoot :disabled="open" placement="top"><QuireTooltipTrigger as-child>
        <QuireBlockHandle :label="text.handle" :badge="rail.badge.text" :icon="rail.badge.icon" :tone="rail.tone" :aria-expanded="open" aria-haspopup="menu"
          data-md-block-handle @pointerdown="controls.press($event)" @contextmenu.prevent="menu(true)" @keydown.enter.prevent="menu(true)" @keydown.space.prevent="menu(true)" />
      </QuireTooltipTrigger><QuireTooltipContent :content="text.hint" /></QuireTooltipRoot>
    </div>
    <Menu v-if="open && !controls.dragging" :controls="controls" :locale="locale" :mentions="mentions" @close="menu(false)"
      @insert="(side, value) => emit('insert', { controls, side, value })" />
    <div v-if="rail.ghost" class="md-block-ghost qk-layout-row" :style="rail.ghost" data-md-block-ghost>
      <QuireIcon name="gripVertical" :size="16" /><span>{{ rail.summary }}</span>
    </div>
    <div v-if="rail.drop" class="md-block-drop" :style="rail.drop" data-md-block-drop />
  </div>
</template>
