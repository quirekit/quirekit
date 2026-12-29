<script setup lang="ts">
import { computed, useId } from "vue";
import { QuireInput, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import { projectLinkTargets, projectLinkFields } from "../../formatting/link/form";
import type { EditorLinkDraft } from "../../formatting/link/types";
import "./link-form.css";

const props = defineProps<{
  /** Current draft fields. */ modelValue: EditorLinkDraft;
  /** Product language. */ locale: string;
  /** Bookmark names available as targets. */ bookmarks: readonly string[];
  /** Readable labels of bookmarks whose names are generated; others show their name. */ bookmarkLabels?: Readonly<Record<string, string>>;
  /** Whether the display-text field is shown. */ showText: boolean;
  /** Preserve complex labels while allowing address changes. */ textReadOnly?: boolean;
  /** Product maximum for an editable label. */ textMaxLength?: number;
  /** Stable id prefix for host-managed initial focus. */ idPrefix?: string;
  /** Product selector for document navigation. */ documentField?: string;
  /** Optional product presentation for the mode buttons. */ modeClass?: string;
  /** Whether the typed address is rejected by the link policy. */ addressInvalid: boolean;
  /** Whether editing is disabled. */ disabled?: boolean;
  /** Ownership markers on the portalled popup. */ popupAttributes?: Record<string, unknown>;
  /** Headings offered after the document top. Omit to hide document navigation. */
  headings?: readonly { readonly value: string; readonly label: string }[];
}>();
const emit = defineEmits<{ "update:modelValue": [draft: EditorLinkDraft] }>();
const prefix = props.idPrefix ?? useId();
const textId = prefix + "-display-text";
const addressId = prefix + "-address";
const targets = computed(() => projectLinkTargets(props.locale, props.headings, props.disabled));
const fields = computed(() => projectLinkFields(props.locale, props.bookmarks, props.bookmarkLabels));

/** @param patch - Changed fields, leaving values in inactive modes intact. */
function update(patch: Partial<EditorLinkDraft>): void {
  if (!props.disabled) emit("update:modelValue", { ...props.modelValue, ...patch });
}

/** @param value - Candidate segmented-control key. */
function selectMode(value: string | null | undefined): void {
  const mode = targets.value.modes.find(item => item.value === value);
  if (mode) update({ mode: mode.value });
}
</script>

<template>
  <div class="qk-editor-link-form qk-layout-panel">
    <template v-if="showText">
      <label :for="textId">{{ fields.text }}</label>
      <QuireInput :id="textId" width="100%" type="text" data-field="link-display-text" clearable :disabled="disabled"
        :read-only="textReadOnly" v-bind="textMaxLength === undefined ? {} : { maxlength: textMaxLength }"
        :placeholder="fields.textHint"
        :model-value="modelValue.text" @update:model-value="!textReadOnly && update({ text: $event ?? '' })" />
    </template>
    <slot name="feedback" />
    <QuireSegmented equal :class="modeClass" :label="fields.mode" :items="targets.modes"
      :model-value="modelValue.mode" @update:model-value="selectMode" />
    <template v-if="modelValue.mode === 'external'">
      <label :for="addressId">{{ fields.address }}</label>
      <QuireInput :id="addressId" width="100%" type="text" data-field="link-address" clearable :disabled="disabled" :invalid="addressInvalid"
        :placeholder="fields.addressHint"
        :model-value="modelValue.href" @update:model-value="update({ href: $event ?? '' })" />
      <p v-if="addressInvalid" class="qk-editor-link-form__error" role="alert">
        {{ fields.error }}
      </p>
    </template>
    <QuireSelect v-else-if="modelValue.mode === 'document'" width="100%" :data-field="documentField ?? 'link-document'"
      :content-props="{ lang: locale, ...popupAttributes }" :label="fields.document" :items="targets.documents" :disabled="disabled"
      :model-value="modelValue.document ?? 'top'" @update:model-value="update({ document: $event || 'top' })" />
    <QuireSelect v-else width="100%" data-field="link-bookmark" :content-props="{ lang: locale, ...popupAttributes }"
      :label="fields.bookmark" :items="fields.options" :disabled="disabled || !fields.options.length"
      :placeholder="fields.bookmarkHint"
      :model-value="modelValue.bookmark ?? ''" @update:model-value="update({ bookmark: $event || null })" />
  </div>
</template>
