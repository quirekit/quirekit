<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";
import { QuireButton, QuireCheckbox, QuireColorPicker, QuireDialogContent, QuireField, QuireFileUpload, QuireImageCropper, QuireInput, QuireSegmented } from "@quirekit/ui/vue";
import type { FlowchartImage } from "@quirekit/flowchart";
import type { QuireKitTheme } from "@quirekit/ui";
import { createFlowMediaDraft, flowMediaIcons } from "../../media/draft";
import type { FlowMediaRequest } from "../../media/types";
import { useFlowMessages } from "../messages";
import MediaPreview from "./preview.vue";
import "./panel.css";

const props = defineProps<{ /** Frozen source task. */ request: FlowMediaRequest; /** Current host theme for the initial icon color. */ theme: QuireKitTheme; /** Guarded commit. */ apply: (image: FlowchartImage) => void }>();
const emit = defineEmits<{ close: [] }>();
const { t, locale, failure } = useFlowMessages();
const model = createFlowMediaDraft(props.request, props.theme.scheme === "dark");
const state = shallowRef(model.read());
const uploadHost = ref<HTMLElement>(), cropper = ref<InstanceType<typeof QuireImageCropper>>();
onBeforeUnmount(model.subscribe(() => { state.value = model.read(); }));
const view = computed(() => model.project(state.value));
const icons = computed(() => flowMediaIcons(locale.value, state.value.color));

/** Read the last pointer position even when confirming directly from crop mode. */
function save(): void {
  if (model.finish(cropper.value?.getCrop()?.crop, props.apply)) emit("close");
}
</script>
<template>
  <QuireDialogContent :title="t(request.node ? '编辑图片' : '插入图片与图标')" :description="t('图片随图表保存，支持 PNG、JPEG、WebP 和静态 SVG。')" size="large" :error-text="failure(state.error)">
    <div class="qk-flow-media qk-layout-section" @compositionstart="model.edit({ composing: true })" @compositionend="model.edit({ composing: false })">
      <div v-if="state.cropping && view.image" class="qk-flow-media__crop">
        <QuireImageCropper ref="cropper" :model-value="state.crop" @update:model-value="$event && model.edit({ crop: $event })" :src="view.image.dataUrl" :alt="state.alt" :height="320" @ready="model.ready" @error="model.failed" />
        <QuireButton variant="outline" icon="check" :disabled="!state.cropReady" @click="model.finish(cropper?.getCrop()?.crop)">{{ t('完成裁剪') }}</QuireButton>
        <p>{{ t('只调整可见范围，原图保留在图表中。') }}</p>
      </div>
      <div v-else class="qk-flow-media__chooser">
        <QuireSegmented :model-value="state.tab" @update:model-value="$event && model.edit({ tab: $event })" class="justify-self-start" :label="t('图片来源')" :items="[{ value: 'upload', label: t('上传图片') }, { value: 'icons', label: t('常用图标') }]" :disabled="state.busy" />
        <div v-if="state.tab === 'upload'" ref="uploadHost" class="qk-flow-media__upload qk-layout-form">
          <QuireFileUpload :model-value="state.file ? [state.file] : []" :label="t('选择图片文件')" :description="t('拖放图片到这里，或点击选择')" :hint="t('单个文件最多 8 MB；图片内容与尺寸会在导入时检查。')" :accept="model.sources" :max-file-size="8e6" :disabled="state.busy" :invalid="!!state.error" @file-change="uploadHost && model.upload($event.acceptedFiles[0], uploadHost.ownerDocument)" />
          <span v-if="state.busy" role="status">{{ t('正在读取图片…') }}</span>
        </div>
        <div v-else class="qk-flow-media__icons qk-layout-stack" role="group" :aria-label="t('常用图标')">
          <QuireButton v-for="item in icons" :key="item.id" class="qk-flow-media__icon-button" variant="ghost" :aria-label="item.label" :aria-pressed="state.icon === item.id" @click="model.choose(item.id, item.label)"><span class="qk-flow-media__icon qk-layout-stack"><img :src="item.src" alt="" /><span>{{ item.label }}</span></span></QuireButton>
        </div>
      </div>
      <div class="qk-flow-media__details">
        <div class="qk-flow-media__preview"><MediaPreview v-if="view.image" :image="view.image" :width="view.frame.width" :height="view.frame.height" /><span v-else>{{ t('选择图片或图标') }}</span></div>
        <QuireButton v-if="view.image && !state.cropping" variant="outline" icon="crop" :disabled="state.busy" @click="model.crop">{{ t('裁剪图片…') }}</QuireButton>
        <QuireSegmented v-if="view.image" :model-value="state.fit" @update:model-value="model.edit({ fit: $event === 'cover' ? 'cover' : 'contain' })" equal :label="t('图框适应方式')" :items="[{ value: 'contain', label: t('完整显示') }, { value: 'cover', label: t('填满图框') }]" :disabled="state.busy" />
        <QuireCheckbox v-if="view.image" :checked="state.locked" @update:checked="model.edit({ locked: $event === true })" :label="t('锁定缩放比例')" :description="t('拖动调整尺寸时保留图框比例。')" :disabled="state.busy" />
        <QuireField :label="t('图片说明')" width="100%" v-slot="{ controlProps }"><QuireInput v-bind="controlProps" :model-value="state.alt" @update:model-value="model.edit({ alt: $event })" :maxlength="200" width="100%" /></QuireField>
        <QuireColorPicker v-if="state.icon" :model-value="state.color" @update:model-value="model.edit({ color: $event })" :label="t('图标颜色')" :show-alpha="false" :allow-reset="false" />
      </div>
    </div>
    <template #footer><QuireButton variant="outline" @click="emit('close')">{{ t('取消') }}</QuireButton><QuireButton color="primary" variant="solid" :disabled="view.disabled" @click="save">{{ t(request.node ? '应用图片' : '插入图片') }}</QuireButton></template>
  </QuireDialogContent>
</template>
