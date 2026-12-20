<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, watch } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui/vue";
import { normalizeLinkHref } from "@quirekit/extension-link";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { useClipboardAction, QuireCard, QuireToolbar } from "@quirekit/ui/vue";
import { describeBlockLink, followBlockLink } from "../../sections/links";
import { applyBlockLink, removeBlockLink } from "../../links/commands";
import { useBlockLinkContext } from "./context";
import { useBlockLinkScope } from "./state";
import LinkForm from "./form.vue";
import { inlineWebMetadata } from "../../web-card/metadata";
import { webLinkViewMenu, requestedWebLinkView } from "../web-card/menu";

const { t, localize } = useBlockLocale();

const props = defineProps<{
  /** Canonical document session. */ editor: Editor;
  /** Mounted document content host. */ root: HTMLElement;
  /** Live product permission, including changes without a document transaction. */ editable: boolean;
}>();
const surface = ref<HTMLElement>();
const { target, editing, anchor, measure, close } = useBlockLinkContext(props.editor, props.root, surface);
const feedback = ref(""), error = ref("");
const { copy: writeAddress, copying } = useClipboardAction(() => target.value);
/** Primary action and readable destination, read when the card opens; a document change closes it. */
const destination = computed(() => {
  const href = target.value?.range?.href ?? "", block = href ? describeBlockLink(props.editor, href) : null;
  if (block) return { action: "跳转到文档内位置", icon: "cornerDownRight", text: block.text || t("文档内位置"), address: undefined, missing: !block.present };
  if (/^mailto:/iu.test(href)) return { action: "写邮件", icon: "mail", text: mailRecipients(href), address: undefined, missing: false };
  return { action: "打开链接", icon: "externalLink", text: href || t("打开链接"), address: href || undefined, missing: false };
});
const unavailable = computed(() => destination.value.missing ? { disabled: true, disabledReason: "目标已不存在" } : {});
// The destination is authored text, so only the interface copy around it is translated.
const items = computed<QuireKitToolbarEntry[]>(() => [
  { value: "address", label: destination.value.text, tooltip: destination.value.address ?? t(destination.value.action),
    ...localize(unavailable.value), attributes: { "data-block-link-address": "" } },
  ...localize(actions.value)
]);
const actions = computed<QuireKitToolbarEntry[]>(() => [
  { value: "address-separator", label: "", kind: "separator" },
  ...(target.value?.range && inlineWebMetadata(target.value) && props.editor.state.schema.nodes.webCard ? [webLinkViewMenu(
    target.value.text === target.value.range.href ? "link" : "title",
    view => !!target.value && props.editable && props.editor.can().setBlockLinkView(target.value, view), surface.value
  )] : []),
  { value: "open", label: destination.value.action, icon: destination.value.icon, ...unavailable.value },
  { value: "edit", label: "编辑链接", icon: "edit", disabled: !props.editable },
  { value: "copy", label: "复制链接", icon: "copy", disabled: copying.value },
  { value: "remove", label: "取消链接", icon: "linkOff", disabled: !props.editable }
]);
watch(target, () => { feedback.value = ""; error.value = ""; });
watch(() => props.editable, () => close());

/** @param href - Mail link. @returns Readable recipients without scheme and message fields. */
function mailRecipients(href: string): string {
  const address = href.slice("mailto:".length).split("?", 1)[0]!;
  try { return decodeURIComponent(address) || href; } catch { return address; }
}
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
/** Opens a validated destination only after the user's explicit action. */
function openLink(): void {
  const href = normalizeLinkHref(target.value?.range?.href);
  if (!href) return;
  if (followBlockLink(props.editor, href)) { close(); return; }
  try { props.root.ownerDocument.defaultView?.open(href, "_blank", "noopener,noreferrer"); }
  catch { feedback.value = "无法打开链接，请复制地址后重试"; }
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
  const view = requestedWebLinkView(action), source = target.value;
  if (view && source) {
    if (props.editor.commands.setBlockLinkView(source, view)) {
      if (view === "link" || view === "title") useBlockLinkScope(props.editor).open(false);
      else close(true);
    }
    return;
  }
  if (action === "open" || action === "address") openLink();
  else if (action === "edit" && props.editable) editing.value = true;
  else if (action === "copy") void copy();
  else if (action === "remove") remove();
}
</script>
<template>
  <EditorUIAnchoredOverlay :show="!!target" :anchor="anchor" :resolve-anchor="measure" placement="bottom">
    <div ref="surface" data-block-link-context class="qk-block-link-context">
      <!-- Menu portals remain siblings of this stable content boundary during form transitions. -->
      <div>
        <QuireCard v-if="target && editing" class="qk-block-link-context__surface" variant="raised" density="compact" role="dialog" :aria-label="t(target.range ? t('编辑链接') : t('插入链接'))">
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
