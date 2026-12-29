<script setup lang="ts">
import {
  QuireButton,
  QuireCard,
  QuirePopconfirm,
  QuireTypography
} from "@quirekit/ui/vue";
import { computed, ref, type HTMLAttributes } from "vue";
import type {
  ClassicEditorFontLibrary,
  ClassicEditorLocale,
  ClassicEditorWebFontSource
} from "@classic/types";
import type { ClassicFontHubMessageResolver } from "../types";
import FontHubFeedback from "../feedback.vue";
import { fontSourceFormats } from "@quirekit/editor-ui/controls";

/** Explicitly connected static or protocol-backed font directories. */
interface Props {
  /** Library owns validation, enablement and persistence. */
  readonly library?: ClassicEditorFontLibrary | undefined;
  /** Active display language. */
  readonly locale: ClassicEditorLocale;
  /** Product message resolver. */
  readonly message: ClassicFontHubMessageResolver;
  /** Reactive library source snapshot. */
  readonly sources: readonly ClassicEditorWebFontSource[];
  /** Select overlay ownership attributes. */
  readonly popupProps: HTMLAttributes;
  /** Opens the selected user-connected directory in the catalog. */
  readonly browseSource: (id: string) => void;
}
const props = defineProps<Props>();
const emit = defineEmits<{ /** Open a new draft in this tab. */ add: [] }>();
const formats = computed(() => fontSourceFormats(props.library, props.message));
const feedback = ref("");
const tone = ref<"error" | "success">("success");
const customSources = computed(() => props.sources.filter((source) => source.kind === "custom"));

/**
 * Removes a source without deleting independently added fonts.
 * @param id - Exact user-enabled source identity.
 */
function removeSource(id: string): void {
  feedback.value = "";
  try {
    props.library?.removeCustomSource?.(id);
    tone.value = "success";
    feedback.value = props.message("sourceRemoved");
  } catch (error) {
    tone.value = "error";
    feedback.value = String(error instanceof Error ? error.message : error);
  }
}
</script>

<template>
  <section class="qk-font-hub__custom-sources">
    <div class="qk-font-hub__settings-footer">
      <QuireTypography variant="helper">{{
        message('catalogHelp')
      }}</QuireTypography>
      <QuireButton v-if="formats.length" size="sm" variant="outline" data-font-source-add @click="emit('add')">
        {{ message("addFontSource") }}
      </QuireButton>
    </div>
    <QuireCard
      v-for="source in customSources"
      :key="source.id"
      variant="outline"
      density="compact"
      :description="source.descriptorUrl ?? ''"
    >
      <template #title
        ><QuireTypography variant="control">{{ source.label[locale] }}</QuireTypography></template
      >
      <template #trailing
        ><div class="qk-font-hub__row-actions">
          <QuirePopconfirm
            v-if="library?.removeCustomSource"
            v-bind="popupProps"
            :title="message('confirmRemoveSource')"
            :description="message('removeSourceNotice')"
            :confirm-label="message('removeFont')"
            :confirm-action="() => removeSource(source.id)"
            danger
          >
            <QuireButton size="sm" variant="ghost" color="danger">{{ message("removeFontSource") }}</QuireButton>
          </QuirePopconfirm>
          <QuireButton size="sm" variant="outline" @click="browseSource(source.id)">{{
            message("browseFonts")
          }}</QuireButton>
        </div></template
      >
    </QuireCard>
    <FontHubFeedback :message="feedback" :tone="tone" />
  </section>
</template>
