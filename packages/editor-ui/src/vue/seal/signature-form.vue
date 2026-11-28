<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useId, watch } from "vue";
import { QuireButton, QuireField, QuireInput, QuireInputNumber, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import type { SealLibraryItem, SealStroke } from "@quirekit/seal";
import { cleanSignatureImage, drawStrokeSignature, drawTypedSignature, type SignatureImage } from "@quirekit/seal/browser";
import SignaturePad from "./signature-pad.vue";
import type { EditorSealLibraryDraft, EditorSignatureFont, EditorSignatureFormHandle } from "./types";

const props = defineProps<{
  /** Existing signature when editing. */ item?: SealLibraryItem | undefined;
  /** Product language. */ locale: string;
  /** Document owning the host's canvas and loaded fonts. */ ownerDocument?: Document | undefined;
  /** Host-loaded font choices. */ fonts?: readonly EditorSignatureFont[] | undefined;
  /** Freezes form controls while the host saves. */ disabled: boolean;
}>();
const zh = computed(() => props.locale === "zh-CN"), source = props.item?.source;
const mode = ref<string | null>(source?.kind === "drawn" || source?.kind === "image" ? source.kind : "typed");
const name = ref(props.item?.name ?? ""), text = ref(source?.kind === "typed" ? source.text : "");
const color = ref(source && "color" in source ? source.color : "#1f1f1f"), width = ref(String(props.item?.size.width ?? 36));
const strokes = shallowRef<readonly SealStroke[]>(source?.kind === "drawn" ? source.strokes : []);
const picture = shallowRef<SignatureImage | undefined>(source?.kind === "image" && props.item ? { png: props.item.png, size: props.item.size } : undefined);
const pictureUrl = ref(""), picked = ref<HTMLInputElement>(), error = ref("");
const textId = useId();
const choices = computed(() => props.fonts ?? [
  { label: zh.value ? "楷体" : "Regular script", family: '"LXGW WenKai", "KaiTi", "STKaiti", "Kaiti SC", serif' },
  { label: zh.value ? "行书" : "Handwriting", family: '"Ma Shan Zheng", "Zhi Mang Xing", "STXingkai", "Xingkai SC", cursive' }
]);
const font = ref(source?.kind === "typed" ? source.font : choices.value[0]?.family ?? "");
const fontItems = computed(() => {
  const items = choices.value.map(choice => ({ value: choice.family, label: choice.label }));
  if (font.value && !items.some(item => item.value === font.value)) items.push({ value: font.value, label: zh.value ? "已保存字体" : "Saved font" });
  return items;
});
const modes = computed(() => [{ value: "typed", label: zh.value ? "输入" : "Type" }, { value: "drawn", label: zh.value ? "手绘" : "Draw" }, { value: "image", label: zh.value ? "图片" : "Image" }]);
const colors = computed(() => [{ value: "#1f1f1f", label: zh.value ? "黑色" : "Black" }, { value: "#1d3fb8", label: zh.value ? "蓝色" : "Blue" }]);
let generation = 0, processing: Promise<void> | undefined;
watch(picture, (image, _, cleanup) => {
  pictureUrl.value = image ? URL.createObjectURL(new Blob([image.png.slice()], { type: "image/png" })) : "";
  const url = pictureUrl.value;
  cleanup(() => { if (url) URL.revokeObjectURL(url); });
}, { immediate: true });
onBeforeUnmount(() => { generation++; });

/** @param event - Chosen signature photo. */
async function choose(event: Event): Promise<void> {
  const field = event.target as HTMLInputElement, file = field.files?.[0], token = ++generation;
  field.value = "";
  if (!file) return;
  picture.value = undefined;
  processing = (async () => {
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error(zh.value ? "请选择 20 MiB 以内的签名图片。" : "Choose an image under 20 MiB.");
      const image = await cleanSignatureImage(new Uint8Array(await file.arrayBuffer()), { document: props.ownerDocument ?? document });
      if (token === generation) { picture.value = image; error.value = ""; }
    } catch (cause) { if (token === generation) error.value = cause instanceof Error ? cause.message : String(cause); }
  })();
  await processing;
}

/** @returns A signature raster and the retained creation inputs. */
async function create(): Promise<EditorSealLibraryDraft> {
  await processing;
  const ink = color.value, family = font.value, value = text.value.trim(), penStrokes = strokes.value;
  const wantedWidth = Number(width.value), label = name.value.trim() || value || (zh.value ? "我的签名" : "My signature");
  if (!(wantedWidth > 0 && Number.isFinite(wantedWidth))) throw new Error(zh.value ? "请填写有效的签名宽度。" : "Enter a valid signature width.");
  const ownerDocument = props.ownerDocument ?? document;
  const image = mode.value === "drawn" ? await drawStrokeSignature({ strokes: penStrokes, color: ink, document: ownerDocument })
    : mode.value === "image" ? picture.value : await drawTypedSignature({ text: value, font: family, color: ink, document: ownerDocument });
  if (!image) throw new Error(zh.value ? "请先选择签名图片。" : "Choose a signature picture first.");
  const retained: SealLibraryItem["source"] = mode.value === "drawn" ? { kind: "drawn", strokes: penStrokes, color: ink }
    : mode.value === "image" ? { kind: "image" } : { kind: "typed", text: value, font: family, color: ink };
  return { kind: "signature", name: label, png: image.png, size: { width: wantedWidth, height: wantedWidth * image.size.height / image.size.width }, source: retained };
}
defineExpose<EditorSignatureFormHandle>({ create });
</script>

<template>
  <div class="qk-editor-signature-create">
    <QuireSegmented equal size="sm" :disabled="disabled" :label="zh ? '创建方式' : 'Method'" :items="modes" v-model="mode" />
    <template v-if="mode === 'typed'">
      <label :for="textId">{{ zh ? "签名文字" : "Signature text" }}</label>
      <QuireInput :id="textId" width="100%" :disabled="disabled" data-field="signature-text" v-model="text" />
      <div class="qk-editor-signature-create__row">
        <QuireSelect width="100%" :disabled="disabled" :label="zh ? '字体' : 'Font'" :items="fontItems" :model-value="font" @update:model-value="font = $event || font" />
        <QuireSelect width="100%" :disabled="disabled" :label="zh ? '颜色' : 'Colour'" :items="colors" :model-value="color" @update:model-value="color = $event || color" />
      </div>
      <p class="qk-editor-signature-create__preview" :style="{ fontFamily: font, color }">{{ text || (zh ? "预览" : "Preview") }}</p>
    </template>
    <template v-else-if="mode === 'drawn'">
      <SignaturePad v-model="strokes" :color="color" :disabled="disabled" :label="zh ? '签名书写区' : 'Signature pad'" />
      <div class="qk-editor-signature-create__row">
        <QuireSelect width="100%" :disabled="disabled" :label="zh ? '颜色' : 'Colour'" :items="colors" :model-value="color" @update:model-value="color = $event || color" />
        <QuireButton variant="outline" size="sm" :disabled="disabled || !strokes.length" @click="strokes = []">{{ zh ? "清除" : "Clear" }}</QuireButton>
      </div>
    </template>
    <template v-else>
      <QuireButton variant="outline" size="sm" :disabled="disabled" @click="picked?.click()">{{ zh ? "选择签名照片" : "Choose a photo" }}</QuireButton>
      <input ref="picked" type="file" accept="image/png,image/jpeg" hidden :aria-label="zh ? '选择签名照片' : 'Choose a photo'" @change="choose" />
      <img v-if="pictureUrl" class="qk-editor-signature-create__image" :src="pictureUrl" alt="" />
      <p class="qk-editor-signature-create__note">{{ zh ? "浅色背景会自动去除。" : "A light background is removed." }}</p>
    </template>
    <div class="qk-editor-signature-create__row">
      <QuireField :label="zh ? '名称' : 'Name'">
        <template #default="{ controlProps }"><QuireInput v-bind="controlProps" width="100%" :disabled="disabled" data-field="signature-name" v-model="name" /></template>
      </QuireField>
      <QuireField :label="zh ? '宽度（毫米）' : 'Width (mm)'">
        <template #default="{ controlProps }"><QuireInputNumber v-bind="controlProps" :disabled="disabled" :label="zh ? '宽度（毫米）' : 'Width (mm)'" :min="1" v-model="width" /></template>
      </QuireField>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>

<style>
.qk-editor-signature-create { display: grid; gap: var(--qk-space-surface-compact); color: var(--qk-color-text-primary); font: var(--qk-type-control-font-size)/1.45 var(--qk-type-compact-font-family); }
.qk-editor-signature-create label { color: var(--qk-color-text-secondary); }
.qk-editor-signature-create__row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--qk-space-inline); align-items: end; }
.qk-editor-signature-create__preview { margin: 0; padding: 8px 12px; min-height: 72px; border: 1px dashed var(--qk-color-border-subtle); border-radius: var(--qk-radius-control); background: var(--qk-color-white, #fff); font-size: 40px; line-height: 1.2; overflow: auto; }
.qk-editor-signature-create__image { max-width: 100%; max-height: 120px; justify-self: start; background: var(--qk-color-white, #fff); }
.qk-editor-signature-create__note { margin: 0; color: var(--qk-color-text-secondary); }
</style>
