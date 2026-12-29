<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { computed, onBeforeUnmount, ref } from "vue";
import { QuireButton, QuireColorPicker, QuireDialogContent, QuireField, QuireInputNumber, QuireSegmented } from "@quirekit/ui/vue";
import type { QuireKitTheme } from "@quirekit/ui";
import { flowImageBackground, flowImageControls, flowImageOutput } from "../../ui/image-export";
import { useFlowExportPreview } from "./preview";
import { downloadFlowImage } from "../../ui/download";
import type { FlowExportRequest } from "./types";
import "./panel.css";

const { t, locale, failure } = useFlowMessages();
const props = defineProps<{ /** Frozen source and initial file choice. */ request: FlowExportRequest; /** Opening visual theme. */ theme: QuireKitTheme }>();
const emit = defineEmits<{ /** Closes and cancels any unfinished download. */ close: [] }>();
const range = ref("all"), format = ref<string>(props.request.format), backgroundMode = ref("transparent"), color = ref("#FFFFFF"), colorDraft = ref("#FFFFFF"), scale = ref("2"), mount = ref<HTMLElement>();
const { snapshot, url, loading, error, retry } = useFlowExportPreview(mount, props.request, range, props.theme);
const busy = ref(false), lifetime = new AbortController(); onBeforeUnmount(() => lifetime.abort());
const controls = computed(() => flowImageControls(locale.value, !!props.request.ids.length));
const output = computed(() => flowImageOutput(snapshot.value, format.value, scale.value, locale.value));
const background = computed(() => flowImageBackground(backgroundMode.value, color.value));
/** @param value - Final color only, keeping intermediate picker edits local. */
function commitColor(value: string): void { color.value = value; }
/** @returns Completion of the file built from the exact displayed snapshot and committed settings. */
async function download(): Promise<void> {
  const source = snapshot.value; if (!source || busy.value || !output.value.valid) return;
  busy.value = true; error.value = "";
  try {
    await downloadFlowImage(source, format.value, scale.value, background.value, locale.value, lifetime.signal);
    emit("close");
  } catch (reason) { if (!lifetime.signal.aborted) error.value = reason instanceof Error ? reason.message : String(reason); }
  finally { busy.value = false; }
}
</script>
<template>
  <QuireDialogContent :title="t('导出图片')" :description="t('选择导出范围、背景和清晰度。')" size="large" class="qk-flow-export" :error-text="failure(error)" :busy="busy">
    <div class="qk-flow-export__body qk-layout-section">
      <div class="qk-flow-export__preview" :class="{ 'qk-flow-export__preview--transparent': backgroundMode === 'transparent' }" :style="background ? { backgroundColor: background } : undefined">
        <img v-if="url" :src="url" :alt="t('导出图片预览')" />
        <span v-else>{{ loading ? t('生成预览…') : t('预览暂不可用') }}</span>
      </div>
      <div class="qk-flow-export__settings qk-layout-panel">
        <QuireField :label="t('文件格式')"><QuireSegmented v-model="format" :label="t('文件格式')" :disabled="busy" :items="controls.formats" /></QuireField>
        <QuireField :label="t('导出范围')"><QuireSegmented v-model="range" :label="t('导出范围')" :disabled="busy" :items="controls.areas" /></QuireField>
        <QuireField :label="t('背景')"><QuireSegmented v-model="backgroundMode" :label="t('图片背景')" :disabled="busy" :items="controls.backgrounds" /></QuireField>
        <QuireColorPicker v-if="backgroundMode === 'solid'" v-model="colorDraft" :label="t('导出背景色')" :disabled="busy" :show-alpha="false" :allow-reset="false" @commit="commitColor" @update:open="!$event && commitColor(colorDraft)" />
        <QuireField v-if="format === 'png'" :label="t('清晰度')" :invalid="!output.valid" :error-text="t('请输入大于 0 且不超过 8 的倍率')">
          <template #meta>{{ t('倍') }}</template>
          <QuireInputNumber v-model="scale" :label="t('导出倍率')" :disabled="busy" :min="0.1" :max="8" :step="0.5" :clamp-value-on-blur="false" width="100%" />
        </QuireField>
        <output v-if="snapshot" :aria-label="t('输出尺寸')">{{ output.size }}</output>
        <p :role="output.limited ? 'status' : undefined">{{ output.description }}</p>
      </div>
    </div>
    <div ref="mount" class="qk-flow-export__renderer" aria-hidden="true" inert></div>
    <template #footer>
      <QuireButton v-if="error && !snapshot" variant="ghost" @click="retry">{{ t('重新生成预览') }}</QuireButton>
      <QuireButton variant="outline" @click="emit('close')">{{ t('取消') }}</QuireButton>
      <QuireButton color="primary" variant="solid" :disabled="busy || loading || !snapshot || !output.valid" @click="download">{{ t('下载图片') }}</QuireButton>
    </template>
  </QuireDialogContent>
</template>
