<script setup lang="ts">
import {
  QuireButton,
  QuireTypography,
  QuireField,
  QuireInput
} from "@quirekit/ui/vue";
import { computed } from "vue";
import { fontSettingInput } from "@quirekit/editor-ui/controls";
import type {
  ClassicFontHubController,
  ClassicFontHubMessageResolver,
  ClassicFontHubSourceLabelResolver,
  ClassicFontHubTextResolver
} from "../types";

/** Inputs for one configured provider settings task. */
interface Props {
  /** Shared Font Hub business controller. */
  readonly hub: ClassicFontHubController;
  /** Resolved Font Hub copy. */
  readonly message: ClassicFontHubMessageResolver;
  /** Configured source label resolver. */
  readonly sourceLabel: ClassicFontHubSourceLabelResolver;
  /** Source-contributed text resolver. */
  readonly text: ClassicFontHubTextResolver;
}

const props = defineProps<Props>();
const emit = defineEmits<{ /** Return to the source list. */ close: [] }>();
const source = computed(() => props.hub.sourceSettings.source.value);

/** Saves valid settings and closes only after a successful commit. */
function save(): void {
  if (props.hub.sourceSettings.save()) emit("close");
}
</script>

<template>
  <form v-if="source" class="qk-font-hub__source-form" tabindex="-1" :aria-label="message('configureFontSource')"
    @keydown.esc.stop.prevent="emit('close')" @submit.prevent="save">
    <QuireTypography variant="control">{{ message("configureFontSource") }} · {{ sourceLabel(source) }}</QuireTypography>
    <QuireTypography variant="helper">{{ message("sourceLocalNotice") }}</QuireTypography>
    <div class="qk-font-hub__settings-grid">
      <QuireField
        v-for="field in source.settingFields"
        :key="field.key"
        v-slot="{ controlProps }"
        width="100%"
        :label="text(field.label)"
        :required="field.required === true"
        :invalid="hub.sourceSettings.invalidKeys.value.includes(field.key)"
        :error-text="message('fontSettingRequired')"
      >
        <QuireInput
          v-bind="{
            ...controlProps,
            ...fontSettingInput(source.id, field)
          }"
          width="100%"
          :model-value="hub.sourceSettings.settings.value[field.key] ?? ''"
          autocomplete="off" :spellcheck="false"
          size="sm"
          :class="{ 'qk-font-hub__setting-input--secret': field.secret }"
          :placeholder="field.placeholder ? text(field.placeholder) : undefined"
          @update:model-value="hub.sourceSettings.update(field.key, $event)"
        />
      </QuireField>
    </div>
    <div v-if="hub.sourceSettings.feedbackTone.value === 'error' && hub.sourceSettings.feedback.value"
      role="alert">{{ hub.sourceSettings.feedback.value }}</div>
    <div class="qk-font-hub__form-actions">
      <QuireButton type="button" variant="text" @click="emit('close')">
        {{ message("cancel") }}
      </QuireButton>
      <QuireButton type="submit" color="primary" variant="solid" size="sm">
        {{ message("saveSourceSettings") }}
      </QuireButton>
    </div>
  </form>
</template>
