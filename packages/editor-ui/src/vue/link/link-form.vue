<script setup lang="ts">
import { computed, useId } from "vue";
import { QuireInput, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import { projectLinkTargets } from "../../formatting/link/form";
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
const zh = computed(() => props.locale === "zh-CN");
const prefix = props.idPrefix ?? useId();
const textId = prefix + "-display-text";
const addressId = prefix + "-address";
const targets = computed(() => projectLinkTargets(props.locale, props.headings, props.disabled));
const options = computed(() => props.bookmarks.map(name => ({ value: name, label: props.bookmarkLabels?.[name] ?? name })));
const bookmarkLabel = computed(() => zh.value ? "选择书签" : "Select a bookmark");
const documentLabel = computed(() => zh.value ? "选择文档顶端或标题" : "Select document top or heading");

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
      <label :for="textId">{{ zh ? "显示文本" : "Text to display" }}</label>
      <QuireInput :id="textId" width="100%" type="text" data-field="link-display-text" clearable :disabled="disabled"
        :read-only="textReadOnly" v-bind="textMaxLength === undefined ? {} : { maxlength: textMaxLength }"
        :placeholder="zh ? '留空则显示链接地址' : 'Leave empty to display the link address'"
        :model-value="modelValue.text" @update:model-value="!textReadOnly && update({ text: $event ?? '' })" />
    </template>
    <slot name="feedback" />
    <QuireSegmented equal :class="modeClass" :label="zh ? '链接' : 'Link'" :items="targets.modes"
      :model-value="modelValue.mode" @update:model-value="selectMode" />
    <template v-if="modelValue.mode === 'external'">
      <label :for="addressId">{{ zh ? "链接地址" : "Link address" }}</label>
      <QuireInput :id="addressId" width="100%" type="text" data-field="link-address" clearable :disabled="disabled" :invalid="addressInvalid"
        :placeholder="zh ? 'https://example.com 或 #书签' : 'https://example.com or #bookmark'"
        :model-value="modelValue.href" @update:model-value="update({ href: $event ?? '' })" />
      <p v-if="addressInvalid" class="qk-editor-link-form__error" role="alert">
        {{ zh ? "请输入有效且安全的链接地址。" : "Enter a valid, safe link address." }}
      </p>
    </template>
    <QuireSelect v-else-if="modelValue.mode === 'document'" width="100%" :data-field="documentField ?? 'link-document'"
      :content-props="{ lang: locale, ...popupAttributes }" :label="documentLabel" :items="targets.documents" :disabled="disabled"
      :model-value="modelValue.document ?? 'top'" @update:model-value="update({ document: $event || 'top' })" />
    <QuireSelect v-else width="100%" data-field="link-bookmark" :content-props="{ lang: locale, ...popupAttributes }"
      :label="bookmarkLabel" :items="options" :disabled="disabled || !options.length"
      :placeholder="options.length ? bookmarkLabel : zh ? '当前文档没有可用书签' : 'This document has no available bookmarks'"
      :model-value="modelValue.bookmark ?? ''" @update:model-value="update({ bookmark: $event || null })" />
  </div>
</template>
