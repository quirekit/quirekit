<script setup lang="ts">
import {
  QuireButton,
  QuireCard,
  QuireField,
  QuireInput,
  QuireSelect,
  QuireTypography
} from "@quirekit/ui/vue";
import { fontSourceFormats } from "@quirekit/editor-ui/controls";
import { computed, onUnmounted, ref, watch, type HTMLAttributes } from "vue";
import type {
  ClassicEditorCustomWebFontSourceRecord,
  ClassicEditorFontLibrary,
  ClassicEditorLocale,
  ClassicEditorStylesheetFontSourceRecord
} from "@classic/types";
import type { ClassicFontHubMessageResolver } from "../types";

/** Inputs for the user-connected font-source task. */
interface Props {
  /** Library that validates, enables, and persists a source. */
  readonly library?: ClassicEditorFontLibrary | undefined;
  /** Active product locale. */
  readonly locale: ClassicEditorLocale;
  /** Product message resolver. */
  readonly message: ClassicFontHubMessageResolver;
  /** Theme and overlay ownership attributes forwarded to portalled content. */
  readonly popupProps: HTMLAttributes;
}

const props = defineProps<Props>();
const emit = defineEmits<{ /** Discard the draft or return after enabling. */ close: [] }>();
const formats = computed(() => fontSourceFormats(props.library, props.message));
const mode = ref(formats.value[0]?.value ?? "");
const url = ref("");
const name = ref("");
const inspecting = ref(false);
const inspected = ref<
  ClassicEditorStylesheetFontSourceRecord | ClassicEditorCustomWebFontSourceRecord
>();
const errorText = ref("");
let revision = 0;

const sourceName = computed(() => {
  const record = inspected.value;
  if (!record) return "";
  return "css" in record
    ? record.name
    : record.descriptor.name.translations?.[props.locale] ?? record.descriptor.name.default;
});

watch([url, name, mode], () => {
  revision++;
  inspected.value = undefined;
  errorText.value = "";
}, { flush: "sync" });

onUnmounted(() => {
  revision++;
});

/** Reads source metadata without enabling or downloading its font binaries. */
async function inspectSource(): Promise<void> {
  if (inspecting.value || !url.value.trim()) return;
  const current = ++revision;
  inspecting.value = true;
  inspected.value = undefined;
  errorText.value = "";
  try {
    const record = mode.value === "css"
      ? await props.library?.inspectStylesheetSource?.(url.value.trim(), name.value.trim())
      : await props.library?.inspectCustomSource?.(url.value.trim());
    if (!record) {
      throw new Error(
        props.message('sourceUnavailable')
      );
    }
    if (current === revision) inspected.value = record;
  } catch (error) {
    if (current === revision) {
      errorText.value = `${props.message("sourceTestFailed")}：${String(
        error instanceof Error ? error.message : error
      )}`;
    }
  } finally {
    inspecting.value = false;
  }
}

/** Enables the validated source and closes the focused task. */
function enableSource(): void {
  const record = inspected.value;
  if (!record) return;
  errorText.value = "";
  try {
    if ("css" in record) {
      if (!props.library?.enableStylesheetSource) {
        throw new Error(props.message("sourceUnavailable"));
      }
      props.library.enableStylesheetSource(record);
    } else {
      if (!props.library?.enableCustomSource) {
        throw new Error(props.message("sourceUnavailable"));
      }
      props.library.enableCustomSource(record);
    }
    emit("close");
  } catch (error) {
    errorText.value = String(error instanceof Error ? error.message : error);
  }
}
</script>

<template>
  <form class="qk-font-hub__source-form" tabindex="-1" :aria-label="message('addFontSource')"
    @keydown.esc.stop.prevent="emit('close')" @submit.prevent="enableSource">
    <QuireTypography variant="control">{{ message("addFontSource") }}</QuireTypography>
    <QuireTypography variant="helper">{{ message("sourceHelp") }}</QuireTypography>
    <div class="qk-font-hub__source-settings">
      <QuireField
        v-if="formats.length > 1"
        v-slot="{ controlProps }"
        width="100%"
        :label="message('sourceFormat')"
      >
        <QuireSelect
          v-bind="controlProps"
          v-model="mode"
          size="sm"
          width="100%"
          :label="message('sourceFormat')"
          :content-props="popupProps"
          :items="formats"
        />
      </QuireField>
      <QuireField
        v-if="mode === 'css'"
        v-slot="{ controlProps }"
        width="100%"
        :label="message('sourceName')"
      >
        <QuireInput
          v-bind="controlProps"
          v-model="name"
          size="sm"
          width="100%"
          :maxlength="100"
          :placeholder="message('sourceExample')"
        />
      </QuireField>
      <QuireField
        v-slot="{ controlProps }"
        width="100%"
        :label="
          mode === 'css'
            ? message('stylesheetUrl')
            : message('descriptorUrl')
        "
        :description="
          mode === 'css'
            ? message('stylesheetAccess')
            : message('fontDescriptorHelp')
        "
      >
        <QuireInput
          v-bind="controlProps"
          v-model="url"
          width="100%"
          size="sm"
          clearable
          required
          :placeholder="
            mode === 'css'
              ? 'http://localhost:8080/fonts.css'
              : 'https://fonts.example.com/source.json'
          "
        />
      </QuireField>
      <QuireCard
        v-if="inspected"
        variant="outline"
        density="compact"
        :description="message('sourceValidated')"
      >
        <template #title>
          <QuireTypography variant="control">{{ sourceName }}</QuireTypography>
        </template>
      </QuireCard>
    </div>
    <div v-if="errorText" role="alert">{{ errorText }}</div>
    <div class="qk-font-hub__form-actions">
      <QuireButton type="button" variant="text" @click="emit('close')">
        {{ message("cancel") }}
      </QuireButton>
      <QuireButton
        type="button"
        size="sm"
        variant="outline"
        :busy="inspecting"
        :disabled="!url.trim()"
        @click="inspectSource"
      >
        {{ inspecting ? message("testingFontSource") : message("testFontSource") }}
      </QuireButton>
      <QuireButton
        type="submit"
        size="sm"
        color="primary"
        variant="solid"
        :disabled="!inspected || inspecting"
      >
        {{ message("enableFontSource") }}
      </QuireButton>
    </div>
  </form>
</template>
