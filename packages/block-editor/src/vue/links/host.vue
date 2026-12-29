<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, watch } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui/vue";
import { useClipboardAction, QuireCard, QuireToolbar, QuireDrawerRoot, QuireDrawerContent, useQuireNarrowLayout } from "@quirekit/ui/vue";
import { blockLinkRows, blockLinkTools, runBlockLinkTool } from "../../links/tools";
import { applyBlockLink, removeBlockLink } from "../../links/commands";
import { useBlockLinkContext } from "./context";
import { useBlockLinkScope } from "./state";
import LinkForm from "./form.vue";
const { t, locale } = useBlockLocale();

const props = defineProps<{
  /** Canonical document session. */ editor: Editor;
  /** Mounted document content host. */ root: HTMLElement;
  /** Live product permission, including changes without a document transaction. */ editable: boolean;
}>();
const surface = ref<HTMLElement>();
const narrow = useQuireNarrowLayout(computed(() => props.root.ownerDocument.documentElement), 560);
const { target, editing, anchor, measure, close } = useBlockLinkContext(props.editor, props.root, surface, narrow);
const feedback = ref(""), error = ref("");
const { copy: writeAddress, copying } = useClipboardAction(() => target.value);
const items = computed(() => target.value ? blockLinkTools(props.editor, target.value, locale.value, copying.value, surface.value) : []);
const title = computed(() => t(target.value?.range ? "编辑链接" : "插入链接"));
watch(target, () => { feedback.value = ""; error.value = ""; });
watch(() => props.editable, () => close());

/** @param href - Draft address. @param text - Draft display text. */
function apply(href: string, text: string): void {
  if (target.value && applyBlockLink(props.editor, target.value, href, text)) close(true);
  else error.value = "请输入有效的链接地址和单行文本";
}
/** Removes only the link mark through an independently undoable canonical command. */
function remove(): void {
  if (target.value && removeBlockLink(props.editor, target.value)) close(true);
  else error.value = "链接已发生变化，请重新选择";
}
/** Copies the captured address without letting an old async result overwrite a later task. */
async function copy(): Promise<void> {
  await writeAddress({
    ownerDocument: props.root.ownerDocument, readValue: () => target.value?.range?.href ?? "", timeout: 2000,
    onSuccess: () => { feedback.value = "链接已复制"; },
    onError: () => { feedback.value = "复制失败，请重试"; }
  });
}
/** @param action - Shared public toolbar intent. */
function execute(action: string): void {
  if (!target.value) return;
  switch (runBlockLinkTool(props.editor, target.value, props.root.ownerDocument, action)) {
    case "refresh": useBlockLinkScope(props.editor).open(false); break;
    case "focus": close(true); break;
    case "dismiss": close(); break;
    case "error": feedback.value = "无法打开链接，请复制地址后重试"; break;
    case "edit": editing.value = true; break;
    case "copy": void copy(); break;
    case "remove": remove(); break;
  }
}
</script>
<template>
  <QuireDrawerRoot v-if="narrow && target" side="bottom" open :drag-enabled="false" :close-on-interact-outside="!editing" @update:open="!$event && close(true)">
    <QuireDrawerContent :title="editing ? title : t('链接快捷操作')" size="large">
      <LinkForm v-if="editing" :target="target" :error="t(error)" @apply="apply" @cancel="close(true)" @remove="remove" />
      <div v-else ref="surface" data-block-link-context class="qk-block-link-context">
        <QuireToolbar :rows="blockLinkRows(items,locale)" class="qk-block-link-context__toolbar" :label="t('链接快捷操作')"
          align="center" variant="plain" mode="mobile" overflow="visible" popup-presentation="bottom" preserve-focus @execute="execute($event.value)" />
        <p v-if="feedback" class="qk-block-link-context__feedback" role="status">{{ t(feedback) }}</p>
      </div>
    </QuireDrawerContent>
  </QuireDrawerRoot>
  <EditorUIAnchoredOverlay v-else :show="!!target" :anchor="anchor" :resolve-anchor="measure" placement="bottom">
    <div ref="surface" data-block-link-context class="qk-block-link-context">
      <!-- Menu portals remain siblings of this stable content boundary during form transitions. -->
      <div>
        <QuireCard v-if="target && editing" class="qk-block-link-context__surface" variant="raised" density="compact" role="dialog" :aria-label="title">
          <LinkForm :target="target" :error="t(error)" @apply="apply" @cancel="close(true)" @remove="remove" />
        </QuireCard>
        <div v-else-if="target">
          <QuireToolbar :items="items" class="qk-block-link-context__toolbar" :label="t('链接快捷操作')" variant="elevated" align="start" overflow="visible" preserve-focus @execute="execute($event.value)" />
          <p v-if="feedback" class="qk-block-link-context__feedback" role="status">{{ t(feedback) }}</p>
        </div>
      </div>
    </div>
  </EditorUIAnchoredOverlay>
</template>
