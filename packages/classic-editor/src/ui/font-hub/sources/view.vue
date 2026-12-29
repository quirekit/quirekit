<script setup lang="ts">
import {
  QuireButton,
  QuireCard,
  QuireEmptyState,
  QuireTypography
} from "@quirekit/ui/vue";
import { nextTick, ref, watch, type HTMLAttributes } from "vue";
import type {
  ClassicEditorFontLibrary,
  ClassicEditorLocale
} from "@classic/types";
import CustomSourceManager from "./custom-manager.vue";
import SourceSettings from "./settings-form.vue";
import SourceConnection from "./connection-form.vue";
import type {
  ClassicFontHubController,
  ClassicFontHubMessageResolver,
  ClassicFontHubSourceLabelResolver,
  ClassicFontHubTextResolver
} from "../types";

/** Inputs for the source configuration and extension task. */
interface Props {
  /** Shared Font Hub business controller. */
  readonly hub: ClassicFontHubController;
  /** Mounted font-library authority. */
  readonly library?: ClassicEditorFontLibrary | undefined;
  /** Active product locale. */
  readonly locale: ClassicEditorLocale;
  /** Resolved Font Hub copy. */
  readonly message: ClassicFontHubMessageResolver;
  /** Configured source label resolver. */
  readonly sourceLabel: ClassicFontHubSourceLabelResolver;
  /** Source-contributed text resolver. */
  readonly text: ClassicFontHubTextResolver;
  /** Theme and overlay attributes forwarded to Select content. */
  readonly popupProps: HTMLAttributes;
}

const props = defineProps<Props>();
const connecting = defineModel<boolean>("connecting", { required: true });
const panel = ref<HTMLElement>();

// Keep the entire task within the current tab, including validation and focus return.
watch([connecting, props.hub.sourceSettings.sourceId], async ([adding, id], previous) => {
  await nextTick();
  const target = adding || id ? "form" : previous?.[0] ? "[data-font-source-add]"
    : previous?.[1] ? `[data-font-source-settings="${CSS.escape(previous[1])}"]` : undefined;
  if (target) panel.value?.querySelector<HTMLElement>(target)?.focus();
}, { immediate: true });

/** Discard the current draft and return to its source list. */
function cancel(): void {
  if (connecting.value) connecting.value = false;
  else props.hub.sourceSettings.close();
}

/**
 * Opens a catalog through the public controller, without coupling source settings.
 * @param id - User-selected source identity.
 */
function browseSource(id: string): void {
  props.hub.selectedSourceId.value = id;
  props.hub.selectView("catalog");
}

</script>

<template>
  <div ref="panel" class="qk-font-hub__sources">
    <SourceConnection v-if="connecting" :library="library" :locale="locale" :message="message"
      :popup-props="popupProps" @close="cancel" />
    <SourceSettings v-else-if="hub.sourceSettings.source.value" :hub="hub"
      :message="message" :source-label="sourceLabel" :text="text" @close="cancel" />
    <template v-else>
      <CustomSourceManager :library="library" :locale="locale" :message="message"
        :sources="hub.sources.value" :popup-props="popupProps"
        :browse-source="browseSource" @add="connecting = true" />
      <div class="qk-font-hub__source-list">
        <QuireCard
          v-for="source in hub.sources.value.filter((item) => item.kind !== 'custom')"
          :key="source.id"
          variant="outline"
          density="compact"
          :description="source.description ? text(source.description) : ''"
        >
          <template #title>
            <QuireTypography variant="control">{{ sourceLabel(source) }}</QuireTypography>
          </template>
          <template #trailing>
            <div class="qk-font-hub__row-actions">
              <QuireButton v-if="library && source.settingFields.length"
                  size="sm"
                  variant="ghost"
                  :data-font-source-settings="source.id"
                  @click="hub.sourceSettings.open(source.id)"
                >
                  {{ message("sourceSettings") }}
                </QuireButton>
              <QuireButton size="sm" variant="outline" @click="browseSource(source.id)">
                {{ message("browseFonts") }}
              </QuireButton>
            </div>
          </template>
        </QuireCard>
      </div>
      <QuireEmptyState v-if="!hub.sources.value.length" illustrated scene="search"
        size="sm" :description="message('noFontSources')" />
    </template>
  </div>
</template>
