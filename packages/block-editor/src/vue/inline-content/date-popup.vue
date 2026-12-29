<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, shallowRef, watch } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay, type EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/vue";
import { QuireCalendar, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot } from "@quirekit/ui/vue";
import type { InlineContentRequest } from "../../inline-content/types";
import { bindInlineCalendar, inlineDateAnchorStyle, measureInlineDate } from "../../inline-content/calendar";
import { validInlineDate } from "../../inline-content/value";

const { t } = useBlockLocale();

const props = defineProps<{
  /** Canonical document owner. */ editor: Editor;
  /** Captured atom and immutable source. */ request: InlineContentRequest;
  /** Validation feedback; failed writes keep the panel open. */ error: string;
}>();
const emit = defineEmits<{ select: [value: string]; close: [focus: boolean] }>();
const surface = ref<HTMLElement>();
const anchor = shallowRef<EditorUIAnchoredOverlayAnchor | null>(null);
const anchorStyle = computed(() => inlineDateAnchorStyle(anchor.value));
/** @returns The current document date position. */
function measure() { return measureInlineDate(props.editor, props.request); }
/** @param value - Public Calendar selection; only complete single dates can commit. */
function choose(value: string | readonly string[] | null): void { if (typeof value === "string") emit("select", value); }
/** @param event - Explicit cancellation returns to the date; outside dismissal keeps its new focus owner. */
function escape(event: KeyboardEvent): void {
  if (event.isComposing || event.defaultPrevented) return;
  event.preventDefault(); event.stopPropagation(); emit("close", true);
}
watch(() => props.request, (source, _previous, cleanup) => {
  cleanup(bindInlineCalendar(props.editor, source, () => surface.value, next => { anchor.value = next; }, () => emit("close", false)));
}, { immediate: true });
</script>
<template>
  <!-- View projects the resident date anchor; the public Popover owns the floating surface and dismissal. -->
  <EditorUIAnchoredOverlay v-slot="{ portalTarget }" show :anchor="anchor" :resolve-anchor="measure" placement="exact" unconstrained>
    <QuirePopoverRoot open :auto-focus="false" :restore-focus="false" placement="bottom-start" @escape-key-down="escape" @update:open="!$event && emit('close', false)">
      <QuirePopoverAnchor><span aria-hidden="true" :style="anchorStyle" /></QuirePopoverAnchor>
      <QuirePopoverContent :portal-target="portalTarget" :show-arrow="false" padding="none" border="subtle" :aria-label="t('修改日期')" class="qk-date-picker__panel qk-date-picker__panel--comfortable">
        <div ref="surface">
          <QuireCalendar :label="t('日期')" :model-value="validInlineDate(request.value) ? request.value : null" min="0001-01-01" max="9999-12-31" @update:model-value="choose">
            <template v-if="error" #footer><p role="alert">{{ t(error) }}</p></template>
          </QuireCalendar>
        </div>
      </QuirePopoverContent>
    </QuirePopoverRoot>
  </EditorUIAnchoredOverlay>
</template>
