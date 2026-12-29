<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { onBeforeUnmount, shallowRef, ref, computed } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui/vue";
import { QuireCard, QuireDrawerContent, QuireDrawerRoot, QuireOverlayProvider } from "@quirekit/ui/vue";
import { bindBlockContainers } from "../../containers/host";
import type { BlockContainerEntry, BlockContainerTarget } from "../../containers/types";
import Controls from "./controls.vue";
import ContainerContent from "./content.vue";

const { t } = useBlockLocale();
const props = defineProps<{ /** Canonical owner. */ editor: Editor; /** Compact workspace. */ compact: boolean }>();
const entries = shallowRef<readonly BlockContainerEntry[]>([]), surface = ref<HTMLElement>();
const target = shallowRef<BlockContainerTarget | null>(null);
const host = bindBlockContainers(props.editor, () => surface.value, next => { entries.value = next; }, next => { target.value = next; });
const anchor = computed(() => target.value && !props.compact ? host.measure() : null);
const title = computed(() => t(target.value?.mode === "emoji" ? "高亮块表情" : "容器设置"));
onBeforeUnmount(host.dispose);
</script>
<template>
  <Teleport v-for="entry in entries" :key="entry.key" :to="entry.surface.header"><Controls :entry="entry" @open="host.open" /></Teleport>
  <QuireDrawerRoot v-if="target && compact" side="bottom" open :drag-enabled="false" :restore-focus="false" @update:open="!$event && host.close(true)">
    <QuireDrawerContent :title="title" size="large">
      <div data-block-container-popup><ContainerContent :host="host" :target="target" /></div>
    </QuireDrawerContent>
  </QuireDrawerRoot>
  <EditorUIAnchoredOverlay v-else :show="!!target" :anchor="anchor" :resolve-anchor="host.measure" placement="bottom-start">
    <div ref="surface" class="qk-block-container-popup" data-block-container-popup>
      <QuireOverlayProvider :target="surface" strategy="absolute">
        <QuireCard v-if="target" class="qk-block-container-popup__surface" variant="raised" density="compact" role="dialog" :aria-label="title">
          <ContainerContent :host="host" :target="target" />
        </QuireCard>
      </QuireOverlayProvider>
    </div>
  </EditorUIAnchoredOverlay>
</template>
