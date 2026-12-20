<script setup lang="ts">
import { Drawer } from "@ark-ui/vue/drawer";
import { computed, ref, toRef, watch } from "vue";
import type { QuireKitColorPickerSheetProps } from "../../components/color-picker/types";
import { revealColorInput } from "../../components/color-picker/viewport";
import type { QuireKitDrawerCloseRequest } from "../../components/drawer";
import { panelCloseClass } from "../../shared/controls";
import DrawerFrame from "../drawer/content-frame.vue";
import QuireDrawerRoot from "../drawer/root.vue";
import QuireIcon from "../icon/icon.vue";
import { useQuireKitMessages } from "../locale-provider/context";
import { useQuireOverlayHost } from "../overlay-provider";
import { useTaskPanelViewport } from "../task-panel/viewport";
import PaletteBack from "./back.vue";

const props = withDefaults(defineProps<QuireKitColorPickerSheetProps>(), { portalled: true });
const emit = defineEmits<{
  /** Return from precision editing without closing. */ back: [];
  /** Request dismissal from either page. */ "update:open": [open: boolean];
  /** The physical sheet has exited. */ exitComplete: [];
}>();
defineSlots<{
  /** Palette or editor for the current page. */ default: () => unknown;
  /** Optional fixed actions for confirming a draft. */ footer?: () => unknown;
}>();
const host = useQuireOverlayHost(() => props.portalTarget);
const text = useQuireKitMessages("drawer");
const header = ref<HTMLElement>();
const owner = computed(() => props.anchorEl?.() ?? header.value);
const bounds = useTaskPanelViewport(owner, toRef(props, "open"), ref());
watch(bounds, () => { if (props.open && props.editor) revealColorInput(header.value); }, { flush: "post" });

/** @param request - Escape steps back from precision editing before dismissing the picker. */
function handleClose(request: QuireKitDrawerCloseRequest): void {
  if (props.busy) request.preventDefault();
  else if (props.editor && request.reason === "escape") {
    request.preventDefault();
    emit("back");
  }
}

watch(() => props.editor, editor => {
  if (!props.open) return;
  header.value?.closest('[role="dialog"]')?.querySelector<HTMLElement>(
    editor ? ".qk-color-picker__back" : ".qk-color-picker__more"
  )?.focus({ preventScroll: true });
}, { flush: "post" });
</script>

<template>
  <QuireDrawerRoot
    side="bottom" :drag-enabled="false" :open="open" v-bind="anchorEl ? { finalFocusEl: anchorEl } : {}"
    @close-request="handleClose" @update:open="emit('update:open', $event)" @exit-complete="emit('exitComplete')"
  >
    <DrawerFrame
      :title="title" :content-style="bounds" :content-inert="!open" content-class="qk-layout-color-sheet"
      :portal-target="host.target.value" :portalled="portalled"
    >
      <template #header>
        <header ref="header" class="qk-task-panel__header qk-task-panel__header--bottom">
          <PaletteBack v-if="editor" :disabled="busy" @click="emit('back')" />
          <Drawer.Title :hidden="editor" class="qk-drawer__title">{{ title }}</Drawer.Title>
          <Drawer.CloseTrigger :disabled="busy" :aria-label="text.close" :class="[panelCloseClass, 'qk-drawer__close-trigger', 'qk-drawer__close-trigger--touch']">
            <QuireIcon name="close" :size="16" />
          </Drawer.CloseTrigger>
        </header>
      </template>
      <slot />
      <template v-if="$slots.footer" #footer><slot name="footer" /></template>
    </DrawerFrame>
  </QuireDrawerRoot>
</template>
