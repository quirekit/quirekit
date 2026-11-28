<script setup lang="ts">
import { QuireBlockHandle, QuireIcon, QuireIconButton, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import type { EditorUIBlockRailProps } from "./types";

// Vue would read an omitted boolean as false; the insert button shows unless the host turns it off.
const props = withDefaults(defineProps<EditorUIBlockRailProps>(), { insertButton: true });
const emit = defineEmits<{
  /** Opens the insert panel from the empty-paragraph plus button. */ insert: [];
  /** Primary press on the handle, which may start a drag or open the menu. */ press: [event: PointerEvent];
  /** Keyboard request for the block menu. */ open: [];
}>();
/** @param zh - Chinese label. @param en - English label. @returns Active label. */
const text = (zh: string, en: string): string => props.english ? en : zh;
/** Keeps focus on the pressed control so a cancelled menu returns there. @param event - Rail press. @param control - Pressed control. */
function focusControl(event: PointerEvent, control = event.currentTarget): void {
  if (event.button === 0 && event.isPrimary !== false && control instanceof HTMLElement) control.focus({ preventScroll: true });
}
/** Handle presses are read on the rail itself: the tooltip trigger owns the handle's own listeners. @param event - Press inside the rail. */
function pressRail(event: PointerEvent): void {
  const handle = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-block-handle]") : null;
  if (!handle) return;
  focusControl(event, handle);
  emit("press", event);
}
/** @param event - Key on the focused handle; Enter and Space open the block menu. */
function keyRail(event: KeyboardEvent): void {
  if ((event.key !== "Enter" && event.key !== " ") || !(event.target instanceof Element && event.target.closest("[data-block-handle]"))) return;
  event.preventDefault();
  emit("open");
}
</script>

<template>
  <div class="qk-block-rail" :style="placement" data-block-rail @pointerdown="pressRail" @keydown="keyRail">
    <QuireTooltipRoot v-if="presentation.empty && insertButton" :disabled="menu !== null" placement="top">
      <QuireTooltipTrigger as-child>
        <QuireIconButton size="xs" variant="ghost" :label="text('插入块', 'Insert block')" data-block-add @pointerdown.stop.prevent="focusControl" @click="emit('insert')"><QuireIcon name="plus" /></QuireIconButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent :content="text('插入块', 'Insert block')" />
    </QuireTooltipRoot>
    <QuireTooltipRoot v-if="warning" :disabled="menu !== null" placement="top">
      <QuireTooltipTrigger as-child>
        <span class="qk-block-rail__warning" role="img" :aria-label="warning" tabindex="0" data-block-warning><QuireIcon name="triangleAlert" /></span>
      </QuireTooltipTrigger>
      <QuireTooltipContent :content="warning" />
    </QuireTooltipRoot>
    <QuireTooltipRoot :disabled="menu !== null" placement="top">
      <QuireTooltipTrigger as-child>
        <QuireBlockHandle :label="text('拖动或打开块菜单', 'Drag or open block menu')" :badge="presentation.badge" :icon="presentation.icon" :tone="presentation.tone"
          :aria-expanded="menu === 'block'" aria-haspopup="menu" data-block-handle />
      </QuireTooltipTrigger>
      <QuireTooltipContent :content="text('拖动排序 · 点击打开菜单', 'Drag to reorder · Click for menu')" />
    </QuireTooltipRoot>
  </div>
</template>

<style>
.qk-block-rail { position: absolute; z-index: 20; pointer-events: auto; display: flex; align-items: center; gap: 2px; height: 26px; transform: translateX(-100%); }
.qk-block-rail__warning { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; color: var(--qk-color-warning-text); border-radius: var(--qk-radius-control); }
.qk-block-rail__warning:focus-visible { outline: var(--qk-border-width-focus) solid var(--qk-color-border-focus); outline-offset: 1px; }
</style>
