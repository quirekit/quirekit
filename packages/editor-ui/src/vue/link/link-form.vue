<script setup lang="ts">
import { computed, useId } from "vue";
import { QuireInput, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import type { EditorLinkDraft, EditorLinkTargetMode } from "./types";

const props = defineProps<{
  /** Current draft fields. */ modelValue: EditorLinkDraft;
  /** Product language. */ locale: string;
  /** Bookmark names available as targets. */ bookmarks: readonly string[];
  /** Whether the display-text field is shown, as at a caret or on an existing link. */ showText: boolean;
  /** Whether the typed address is rejected by the link policy. */ addressInvalid: boolean;
  /** Whether editing is disabled. */ disabled?: boolean;
  /** Extra attributes for the bookmark list popup, which renders outside the form. */ popupAttributes?: Record<string, unknown>;
  /** Headings offered after the document top; when given, the form shows Classic's "document top/heading" choice. */
  headings?: readonly { readonly value: string; readonly label: string }[];
}>();
const emit = defineEmits<{ "update:modelValue": [draft: EditorLinkDraft] }>();
const zh = computed(() => props.locale === "zh-CN");
const textId = useId(), addressId = useId();
const modes = computed(() => [{ value: "external", label: zh.value ? "链接" : "Link", disabled: props.disabled },
  { value: "bookmark", label: zh.value ? "书签" : "Bookmark", disabled: props.disabled },
  ...props.headings ? [{ value: "document", label: zh.value ? "文档顶端/标题" : "Document top/heading", disabled: props.disabled }] : []]);
const documentOptions = computed(() => [{ value: "top", label: zh.value ? "文档顶端" : "Document top" }, ...props.headings ?? []]);
const options = computed(() => props.bookmarks.map(name => ({ value: name, label: name })));
/** @param patch - Changed fields. */
function update(patch: Partial<EditorLinkDraft>): void { emit("update:modelValue", { ...props.modelValue, ...patch }); }
</script>

<template>
  <div class="qk-editor-link-form">
  <template v-if="showText">
    <label :for="textId">{{ zh ? "显示文本" : "Text to display" }}</label>
    <QuireInput :id="textId" width="100%" type="text" data-field="link-display-text" clearable :disabled="disabled"
      :placeholder="zh ? '留空则显示链接地址' : 'Leave empty to display the link address'"
      :model-value="modelValue.text" @update:model-value="update({ text: $event ?? '' })" />
  </template>
  <QuireSegmented equal :label="zh ? '链接' : 'Link'" :items="modes" :model-value="modelValue.mode"
    @update:model-value="$event != null && update({ mode: $event as EditorLinkTargetMode })" />
  <template v-if="modelValue.mode === 'external'">
    <label :for="addressId">{{ zh ? "链接地址" : "Link address" }}</label>
    <QuireInput :id="addressId" width="100%" type="text" data-field="link-address" clearable :disabled="disabled" :invalid="addressInvalid"
      :placeholder="zh ? 'https://example.com 或 #书签' : 'https://example.com or #bookmark'"
      :model-value="modelValue.href" @update:model-value="update({ href: $event ?? '' })" />
    <p v-if="addressInvalid" class="qk-editor-link-form__error" role="alert">{{ zh ? "请输入有效且安全的链接地址。" : "Enter a valid, safe link address." }}</p>
  </template>
  <QuireSelect v-else-if="modelValue.mode === 'document'" width="100%" data-field="link-document" :content-props="{ lang: locale, ...popupAttributes }"
    :label="zh ? '选择文档顶端或标题' : 'Select document top or heading'" :items="documentOptions" :disabled="disabled"
    :model-value="modelValue.document ?? 'top'" @update:model-value="update({ document: $event || 'top' })" />
  <QuireSelect v-else width="100%" data-field="link-bookmark" :content-props="{ lang: locale, ...popupAttributes }" :label="zh ? '选择书签' : 'Select a bookmark'" :items="options"
    :placeholder="zh ? (options.length ? '选择书签' : '当前文档没有可用书签') : (options.length ? 'Select a bookmark' : 'This document has no available bookmarks')"
    :disabled="disabled || !options.length" :model-value="modelValue.bookmark ?? ''" @update:model-value="update({ bookmark: $event || null })" />
  </div>
</template>

<style>
/* Same body layout as Classic's link dialog. */
.qk-editor-link-form { display: grid; gap: var(--qk-space-surface); color: var(--qk-color-text-primary); font: 13px/1.45 var(--qk-type-compact-font-family); }
.qk-editor-link-form > label { color: var(--qk-color-text-secondary); font-weight: 600; }
.qk-editor-link-form__error { margin: 0; color: var(--qk-color-danger-solid); }
</style>
