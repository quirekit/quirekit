<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, onBeforeUnmount, watch } from "vue";
import type { Node as PMNode } from "@quirekit/pm";
import { useClipboardAction, QuireButton, QuireIcon } from "@quirekit/ui/vue";
import type { RichContentSurface } from "../../rich-content/types";
import { webLinkTitle } from "../../web-card/metadata";
import { useBlockLinkScope } from "../links/state";
import ObjectToolbar from "../objects/toolbar.vue";
import { blockWebCardActions } from "../../web-card/actions";
import { bindWebPreviewActivation } from "../../web-card/preview/activation";
import { createWebPreviewResize } from "../../web-card/preview/resize";
import WebCard from "./card.vue";

const { t } = useBlockLocale();
const props = defineProps<{
  /** Retained node owner. */ surface: RichContentSurface;
  /** Latest canonical resource. */ node: PMNode;
  /** Live permission. */ editable: boolean;
}>();
const generation = ref(0), failed = ref(false), feedback = ref("");
const frame = ref<HTMLIFrameElement>(), height = ref<number | null>(null);
const resize = createWebPreviewResize(props.surface, () => props.editable, value => { height.value = value; });
const { copy, copying } = useClipboardAction(() => props.node);
const actions = computed(() => blockWebCardActions(props.surface, props.node, props.editable, copying.value, feedback.value, {
  copy, feedback: message => { feedback.value = message; },
  reload: () => { generation.value++; failed.value = false; },
  openLink: editing => useBlockLinkScope(props.surface.editor).open(editing)
}));
const metadata = computed(() => actions.value!.metadata);
watch(frame, (element, _previous, cleanup) => {
  if (element) cleanup(bindWebPreviewActivation(props.surface, element));
}, { flush: "post" });
watch(() => props.editable, editable => { if (!editable) resize.cancel(); });
watch(() => [props.node.attrs.url, props.node.attrs.mode], () => { failed.value = false; feedback.value = ""; });
onBeforeUnmount(resize.cancel);
</script>
<template>
  <div v-if="actions" class="qk-rich-object qk-rich-web" :data-web-view="actions.mode">
    <ObjectToolbar :surface="surface" :label="actions.label" :items="actions.tools" @execute="actions.execute($event.value)" />
    <div class="qk-rich-object__body">
      <div v-if="actions.mode === 'card'" :class="{ 'qk-rich-web--readable': !editable }" @click="!editable && actions.open()" @dblclick="editable && actions.open()">
        <WebCard :metadata="metadata" />
      </div>
      <div v-else class="qk-rich-web-preview-frame" :data-resizing="height !== null || undefined">
        <iframe ref="frame" :key="generation" :src="metadata.url" :title="webLinkTitle(metadata)" :style="{ height: (height ?? metadata.height) + 'px' }" class="qk-rich-embed"
          sandbox="allow-scripts allow-forms allow-presentation" referrerpolicy="no-referrer" loading="lazy" @error="failed = true" />
        <div class="qk-rich-web-preview-frame__source">
          <span>{{ failed ? t('网页暂时无法预览') : webLinkTitle(metadata) }}</span>
          <QuireButton variant="text" size="xs" @click="actions.open">{{ t("打开原网页") }}<template #trailing><QuireIcon name="externalLink" :size="16" /></template></QuireButton>
        </div>
        <button v-if="editable" class="qk-rich-web-resize" data-rich-interactive role="separator" :aria-label="t('调整网页预览高度')" aria-orientation="horizontal"
          :aria-valuenow="height ?? metadata.height" :aria-valuemin="160" :aria-valuemax="800" @pointerdown="resize.drag($event, $event.currentTarget as HTMLElement)" @keydown="resize.key"><span /></button>
      </div>
    </div>
    <span v-if="feedback" class="qk-rich-web-feedback" role="status">{{ t(feedback) }}</span>
  </div>
</template>
