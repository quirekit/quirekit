<script setup lang="ts">
import { computed, provide, ref, shallowRef, watch } from "vue";
import { provideQuireOverlayHost, QuireCard, QuireToolbar } from "@quirekit/ui/vue";
import { editorUIContextCardPortal } from "./context";
import { bindEditorUIContextCard } from "../../controls/context-card/binding";
import { useEditorUIOverlayHost } from "../overlay/context";
import type { EditorUIContextCardPlacement, EditorUIContextCardProps } from "./types";
import "./context-card.css";

const props = defineProps<EditorUIContextCardProps>();
const emit = defineEmits<{
  /** Reports that the card dismissed itself, by Esc or a press outside it and its editor. */
  "update:show": [show: boolean];
}>();
const slots = defineSlots<{
  /** Target summary shown before the actions, such as a link's address. */ leading?: () => unknown;
  /** Toolbar actions. */ default?: () => unknown;
  /** Feedback or detail under the header. */ body?: () => unknown;
}>();
const surface = ref<HTMLElement>();
const placement = shallowRef<EditorUIContextCardPlacement>();
const visible = computed(() => props.show && placement.value !== undefined);
const overlay = useEditorUIOverlayHost();
const layer = computed(() => overlay?.host.value);
provide(editorUIContextCardPortal, () => layer.value ?? props.root);
if (overlay) provideQuireOverlayHost({ target: () => layer.value, strategy: "absolute" });
const viewport = computed(() => props.boundary?.() ?? overlay?.viewport.value ?? undefined);
let binding: ReturnType<typeof bindEditorUIContextCard> | undefined;
watch(() => [props.show, props.revision, props.resolveAnchor, props.root, layer.value, viewport.value] as const, (_, __, cleanup) => {
  placement.value = undefined;
  if (!props.show) return;
  binding = bindEditorUIContextCard({
    props, layer: layer.value ?? undefined, viewport: viewport.value,
    change: value => { placement.value = value; },
    dismiss: () => emit("update:show", false)
  });
  binding.attach(surface.value);
  cleanup(() => { binding?.destroy(); binding = undefined; });
}, { immediate: true });
watch(surface, element => binding?.attach(element), { flush: "post" });
</script>

<template>
  <Teleport :to="layer ?? root">
    <div v-if="visible" ref="surface" v-bind="surfaceAttributes" class="qk-editor-context-card-surface" :data-local="layer ? '' : undefined"
      :style="{ left: `${placement!.left}px`, top: `${placement!.top}px` }" @pointerdown.stop>
      <QuireCard variant="raised" density="compact" role="dialog" :aria-label="label" class="qk-editor-context-card" :class="{ 'has-body': !!slots.body }">
        <div class="qk-editor-context-card__header">
          <div v-if="slots.leading" class="qk-editor-context-card__leading"><slot name="leading" /></div>
          <span v-if="slots.leading && slots.default" class="qk-editor-context-card__divider" aria-hidden="true" />
          <QuireToolbar v-if="slots.default" class="qk-editor-context-card__actions" :label="label" variant="plain" overflow="visible" align="start" preserve-focus>
            <slot />
          </QuireToolbar>
        </div>
        <div v-if="slots.body" class="qk-editor-context-card__body"><slot name="body" /></div>
      </QuireCard>
    </div>
  </Teleport>
</template>
