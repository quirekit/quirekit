<script setup lang="ts">
import { computed } from "vue";
import { classicTextFields } from "./fields";
import { QuireButton, QuireCheckbox, QuireColorPicker, QuireCombobox, QuireField, QuireIcon,
  QuireInputNumberUnit, QuireInspectorSection, QuireSelect, QuireToolbar, QuireToolbarToggle } from "@quirekit/ui/vue";
import type { ClassicEditorRenderContext } from "@classic/types";
import { classicHighlightPaletteRows } from "@classic/extensions/typography/highlight-palette";
import { useTextPanel } from "./use";
import FontField from "./font.vue";
import { EditorUISettingPopover, EditorUIUnderlineGallery as UnderlineGallery, EditorUIUnderlineSample } from "@quirekit/editor-ui/vue";
import CharacterGridPanel from "./grid/panel.vue";
import WordArtEffects from "./effects/word-art.vue";
import "./panel.css";
const props = defineProps<{
  /** Retained product context. */
  context: ClassicEditorRenderContext;
}>();
const controller = useTextPanel(() => props.context);
const { context, editor, disabled, message, value, size, setSize, setColor, setHighlight,
  setUnderlineColor, setUnderline, setEmphasis, setEffect, hidden, setHidden, characterGrid, canSetCharacterGrid,
  setCharacterGrid, setCase, wordArt, themeAccents, changeWordArt } = controller;
const fields = computed(() => classicTextFields(controller,controller.current.value,context.value.locale));
</script>
<template>
  <div class="qk-classic-text" :aria-label="message('title')">
    <QuireInspectorSection :title="message('fonts')">
      <div class="qk-classic-text__fields qk-layout-form">
        <FontField :context="context" target="eastAsia" /><FontField :context="context" target="latin" />
          <QuireField v-slot="{ controlProps }" width="100%" :label="message('size')" :disabled="disabled"><QuireCombobox v-bind="controlProps" :label="message('size')" size="sm" width="100%" :clearable="false" allow-custom-value
            :show-search-icon="false" :model-value="size === null ? null : String(size)" :placeholder="message('mixed')" :items="fields.sizes" @update:model-value="setSize" /></QuireField>
          <div class="qk-editor-setting-row qk-layout-row"><span>{{ message('color') }}</span><span class="qk-editor-setting-row__value">{{ fields.foreground.label }}
            <QuireColorPicker :label="message('color')" :model-value="fields.foreground.color" :reset-label="message('automatic')" :reset-active="fields.foreground.reset"
              :disabled="disabled" :show-alpha="false" :show-eyedropper="false" @commit="setColor" @reset="setColor(null)" /></span></div>
          <div v-if="editor.schema.marks.highlight" class="qk-editor-setting-row qk-layout-row"><span>{{ message('highlight') }}</span><span class="qk-editor-setting-row__value">{{ fields.highlightLabel }}
            <QuireColorPicker :label="message('highlight')" :model-value="fields.highlight ?? '#FFFF00'" :colors="classicHighlightPaletteRows" :show-more="false"
              :reset-label="message('noColor')" :reset-active="fields.highlight === null" :disabled="disabled" :show-alpha="false" :show-eyedropper="false"
              @commit="setHighlight" @reset="setHighlight(null)" /></span></div>
          <EditorUISettingPopover v-if="editor.schema.marks.underline" :label="message('underline')" :text="fields.underlineLabel" :disabled="disabled"
            v-bind="fields.underlineStyle === 'none' ? { swatch: null } : {}">
            <template #swatch><EditorUIUnderlineSample v-if="fields.underlineStyle" :value="fields.underlineStyle" view-box="16 -2 24 24"
              :style="fields.underlineColor.reset ? undefined : { color: fields.underlineColor.color }" /></template>
            <div class="qk-layout-form">
              <UnderlineGallery :locale="context.locale" :model-value="fields.underlineStyle ? [fields.underlineStyle] : []" :disabled="disabled" @select="setUnderline" />
              <div class="qk-editor-setting-row qk-layout-row"><span>{{ message('underlineColor') }}</span>
                <span class="qk-editor-setting-row__value">{{ fields.underlineColor.label }}<QuireColorPicker :label="message('underlineColor')" :model-value="fields.underlineColor.color" :disabled="disabled || fields.underlineStyle === 'none'" :reset-label="message('automatic')"
                  :reset-active="fields.underlineColor.reset" :show-alpha="false" :show-eyedropper="false" @commit="setUnderlineColor" @reset="setUnderlineColor(null)" /></span></div>
            </div>
          </EditorUISettingPopover>
          <div v-if="typeof editor.commands.setEmphasisMark === 'function'" class="qk-editor-setting-row qk-layout-row"><span>{{ message('emphasis') }}</span>
            <QuireSelect :label="message('emphasis')" size="sm" width="120px" :disabled="disabled" :model-value="fields.emphasis"
              :placeholder="message('mixed')" :items="fields.emphasisItems" @update:model-value="setEmphasis" /></div>
        <QuireToolbar :label="message('formatting')" align="start" preserve-focus>
          <QuireToolbarToggle v-for="format in fields.formats" :key="format.key" :label="format.label" :disabled="disabled || format.disabled"
            :model-value="format.pressed" @update:model-value="format.toggle"><span v-if="format.key === 'doubleStrike'" class="qk-classic-text__double-strike">ab</span><QuireIcon v-else :name="format.key" /></QuireToolbarToggle>
        </QuireToolbar>
      </div>
    </QuireInspectorSection>
    <WordArtEffects v-if="editor.schema.marks.textStyle?.spec.attrs?.textEffect" :locale="context.locale" :disabled="disabled"
      :value="wordArt" :theme="themeAccents" :message="message" @change="changeWordArt" />
    <QuireInspectorSection :title="message('effects')">
      <div class="qk-classic-text__fields qk-layout-form">
        <div class="qk-classic-text__effects qk-layout-form">
          <QuireCheckbox v-for="choice in fields.effects" :key="choice.key" :label="choice.label" :disabled="disabled || choice.disabled"
            :checked="choice.checked" @update:checked="setEffect(choice.key, $event === true)" />
        </div>
        <QuireCheckbox v-for="choice in fields.capitals" :key="choice.key" :label="choice.label" :disabled="disabled"
          :checked="choice.checked" @update:checked="setCase(choice.key, $event === true)" />
        <QuireCheckbox v-if="typeof editor.commands.setHiddenText === 'function'" :label="message('hidden')" :description="message('hiddenDescription')" :disabled="disabled"
          :checked="hidden === undefined ? 'indeterminate' : hidden" @update:checked="setHidden($event === true)" />
        <template v-for="field in fields.dimensions" :key="field.key">
          <QuireField v-slot="{ controlProps }" width="100%" :label="field.label" :description="field.description" :disabled="disabled"
            :mixed="field.value === null" :mixed-text="message('mixed')">
            <QuireInputNumberUnit v-bind="{...controlProps,...field.control}" :label="field.label" :unit-label="message('unit')"
              :model-value="field.value" @update:model-value="$event !== null && field.commit($event)" />
          </QuireField>
          <QuireButton v-if="field.restore" size="sm" variant="ghost" :disabled="disabled" @click="field.restore.apply()">
            {{ field.restore.label }}
          </QuireButton>
        </template>
      </div>
    </QuireInspectorSection>
    <CharacterGridPanel v-if="editor.schema.marks.textStyle?.spec.attrs?.characterGrid" :locale="context.locale"
      :checked="characterGrid" :disabled="disabled || !canSetCharacterGrid(characterGrid !== true)"
      :can-restore="value('textStyle', 'characterGrid') !== null" @change="setCharacterGrid" />
  </div>
</template>
