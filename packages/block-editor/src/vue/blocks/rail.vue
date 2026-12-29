<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui/vue";
import { computed, ref } from "vue";
import type { Editor } from "@quirekit/core";
import { QuireActionMenu, QuireBlockHandle, QuireIconButton, QuireIcon, QuireMenu, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import { blockActionDirectory, blockInsertionSlot, insertBesideBlock } from "../../ui/blocks/directory";
import { runBlockMenuAction } from "../../ui/blocks/actions";
import BlockInsertPicker from "../insert/picker.vue";
import BlockMenuItems from "./items.vue";
import BlockDragPreview from "./drag/preview.vue";
import { useBlockRail } from "./gutter/state";
import { createBlockRailPresenter } from "../../ui/blocks/presentation";
import { blockRailMetrics, blockRailPosition } from "../../ui/blocks/rail/geometry";
import { useBlockMenuContext } from "./context";
import { restoreBlockEditorFocus } from "../../ui/focus";

const { t, locale } = useBlockLocale();

const emit = defineEmits<{ feedback: [message: string] }>();
const props = defineProps<{ editor: Editor; viewport: HTMLElement }>();
const { hover, anchor, target, menu, preview, snapshot, open, press, restoreAfterEscape } = useBlockRail(props.editor, props.viewport);
const gutter = ref<HTMLElement>();
const present = createBlockRailPresenter(props.editor);
const presentation = computed(() => hover.value ? present(hover.value.block.node) : null);
// Position the overlay itself, so its hit rectangle never covers the nearby
// disclosure or text. These dimensions are shared with the public button roots.
const { control: controlSize, gap: controlGap } = blockRailMetrics;
const railAnchor = computed(() => anchor.value ? blockRailPosition(anchor.value, !!presentation.value?.empty) : null);
const context = useBlockMenuContext(props.editor, target, () => menu.value === "block");
const slot = computed(() => target.value ? blockInsertionSlot(target.value,"before") : undefined);
const menuAnchor = computed(() => {
  if (!menu.value) return null;
  const rect = gutter.value?.getBoundingClientRect();
  return rect ? { x: rect.left, y: rect.bottom } : anchor.value;
});
/** @param value - Captured structural action. */
async function execute(value: string): Promise<void> {
  if (value.includes("/")) { restoreBlockEditorFocus(props.editor); context.value?.execute(value); menu.value = null; return; }
  const source = target.value;
  menu.value = null;
  const message = source && await runBlockMenuAction(props.editor, source, value);
  if (message) emit("feedback", message);
}
/** @param request - The action path is retained while entering a child page. */
function choose(request: {value:string;path:readonly string[]}) {
  const side = request.path[0];
  if (side !== "before" && side !== "after") return execute(request.value);
  if (!target.value || !insertBesideBlock(props.editor,target.value,side,request.value.slice(side.length+1),() => { menu.value = null; }))
    throw new Error(t("插入位置已变化，请重新打开菜单"));
}
</script>
<template>
  <EditorUIAnchoredOverlay :show="!!hover && !preview" :anchor="railAnchor" unconstrained layer="chrome">
    <div v-if="presentation" ref="gutter" class="qk-block-gutter" data-block-rail :style="{ '--qk-block-handle-size': `${controlSize}px`, gap: `${controlGap}px` }">
      <QuireIconButton v-if="presentation.empty && !anchor?.compact" class="qk-block-gutter__insert" :label="t('插入块')" variant="ghost" size="xs" @pointerdown.prevent @click="open('insert')"><QuireIcon name="plus" /></QuireIconButton>
      <QuireIconButton v-if="anchor?.compact" :label="t('拖动或打开块菜单')" variant="outline" size="xs" inline
        class="qk-block-gutter__handle" :data-block-type="presentation.id" :aria-description="t(presentation.label)"
        :aria-expanded="menu === 'block'" aria-haspopup="menu" @pointerdown="press" @keydown.enter.prevent="open()" @keydown.space.prevent="open()">
        <QuireIcon name="gripVertical" />
      </QuireIconButton>
      <QuireTooltipRoot v-else :disabled="!!menu || !!preview">
        <QuireTooltipTrigger as-child>
          <QuireBlockHandle :label="t('拖动或打开块菜单')" :badge="presentation.badge" :icon="presentation.icon" :tone="presentation.tone" class="qk-block-gutter__handle" :data-block-type="presentation.id" :aria-description="t(presentation.label)" :aria-expanded="menu === 'block'" aria-haspopup="menu" @pointerdown="press" @keydown.enter.prevent="open()" @keydown.space.prevent="open()" />
        </QuireTooltipTrigger>
        <QuireTooltipContent :content="t('{label} · 点击打开菜单，拖动调整顺序', { label: t(presentation.label) })" />
      </QuireTooltipRoot>
    </div>
  </EditorUIAnchoredOverlay>
  <QuireActionMenu v-if="menu === 'block' && target && anchor?.narrow" open presentation="bottom" :title="t('块操作')"
    :actions="blockActionDirectory(editor,target,context?.items ?? [],locale)" :execute="choose" @update:open="!$event && (menu = null)" />
  <EditorUIAnchoredOverlay v-else :show="!!menu" :anchor="menuAnchor" placement="bottom-start">
    <QuireMenu v-if="menu === 'block'" :open="true" :portalled="false" :positioned="false" :aria-label="t('块操作')" :close-on-select="false" width="208px" @keydown="restoreAfterEscape" @update:open="!$event && (menu = null)">
      <BlockMenuItems :editor="editor" :target="target" :context-items="context?.items" @select="execute" @close="menu = null" />
    </QuireMenu>
    <BlockInsertPicker v-if="menu === 'insert' && slot" :editor="editor" :destination="slot" @close="menu = null" />
  </EditorUIAnchoredOverlay>
  <EditorUIAnchoredOverlay :show="!!preview" :anchor="preview ? { x: preview.x, y: preview.y } : null" unconstrained>
    <BlockDragPreview v-if="snapshot" :snapshot="snapshot" />
  </EditorUIAnchoredOverlay>
  <EditorUIAnchoredOverlay :show="!!preview?.line" :anchor="preview?.line ?? null" unconstrained>
    <div v-if="preview?.line" class="qk-block-drop-indicator" :style="{ width: `${preview.line.width}px` }" data-block-drop-line />
  </EditorUIAnchoredOverlay>
</template>
