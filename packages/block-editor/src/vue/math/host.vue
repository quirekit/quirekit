<script setup lang="ts">
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { useBlockLocale } from "../localization/use-locale";
import { defineAsyncComponent, onBeforeUnmount, ref, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import { registerBlockMathHost, commitBlockMath, blockMathTitle, observeBlockMath } from "../../math/tasks";
import type { BlockMathRequest } from "../../math/types";

const { t, locale } = useBlockLocale();

const props = defineProps<{ /** Canonical document owner. */ editor: Editor }>();
const MathPanel = defineAsyncComponent(async () => {
  await import("@quirekit/math-ui/styles.css");
  return (await import("@quirekit/math-ui")).MathAuthoringPanel;
});
const request = shallowRef<BlockMathRequest | null>(null), surface = ref<HTMLElement>(), error = ref("");
let releaseChanges: (() => void) | undefined;
/** Discards the formula draft and releases only this task's subscriptions. */
function close(): void {
  request.value = null; error.value = ""; releaseChanges?.(); releaseChanges = undefined;
  requestAnimationFrame(() => { if (!props.editor.isDestroyed && props.editor.mountedView) props.editor.view.focus(); });
}
const release = registerBlockMathHost(props.editor, source => {
  releaseChanges?.(); request.value = source; error.value = "";
  releaseChanges = observeBlockMath(props.editor,source,value => error.value = value);
});
/** @param document - Complete formula from the common visual authoring panel. @returns True only after the source-bound command succeeds. */
function save(document: { readonly latex: string }): boolean {
  const accepted = !!request.value && commitBlockMath(props.editor, request.value, document.latex);
  if (!accepted) error.value = "公式未保存，请检查内容或重新打开目标";
  return accepted;
}
onBeforeUnmount(() => { release(); releaseChanges?.(); request.value = null; });
</script>
<template>
  <EditorToolDialog v-if="request" open :restore-focus="false" @update:open="!$event && close()"
    :title="t(blockMathTitle(request))" size="large" :error-text="t(error)">
      <div ref="surface" class="qk-block-math-dialog">
        <MathPanel :latex="request.latex" :commit="save" :popup-target="surface" :locale="locale" autofocus @committed="close" @cancel="close" />
      </div>
  </EditorToolDialog>
</template>
