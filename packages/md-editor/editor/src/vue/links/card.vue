<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from "vue";
import type { MsfeEditor, MsfeTarget } from "@quirekit/msfe-core";
import { openLinkDestination } from "@quirekit/msfe-link";
import { useClipboardAction, QuireButton, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot, QuireToolbar } from "@quirekit/ui/vue";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import { removeMdLink } from "../../commands/destination";
import { useMdOverlayTarget } from "../overlays/context";
import { mdEditorMessages } from "../messages";
import type { MdEditorLocale } from "../types";
import { useMdLinkContext } from "./context";
import "./card.css";

const props = defineProps<{
  /** Source owner and navigation policy. */ editor: MsfeEditor;
  /** Whether no other task owns the editor. */ enabled: boolean;
  /** Accessible control language. */ locale: MdEditorLocale;
  /** Uses public touch-sized controls on narrow screens. */ narrow: boolean;
}>();
const emit = defineEmits<{
  /** Owns ordinary-link hover suppression. */ "update:open": [open: boolean];
  /** A validated occurrence handed to the shared settings task. */ edit: [target: MsfeTarget];
}>();
const portal = useMdOverlayTarget(), text = computed(() => mdEditorMessages[props.locale]);
const { current, close } = useMdLinkContext(() => props.editor, () => props.enabled);
const feedback = shallowRef("");
// Destinations are normalized with non-ASCII characters percent-encoded; the card shows them as written.
const displayUrl = computed(() => { const url = current.value?.url ?? ""; try { return decodeURI(url); } catch { return url; } });
watch(current, value => { feedback.value = ""; emit("update:open", !!value); }, { flush: "sync" });
const { copy: writeAddress, copying } = useClipboardAction(() => current.value);
const entries = computed<QuireKitToolbarEntry[]>(() => {
  // Permission changes close the card; reopening must read the new editor state.
  void current.value;
  return [
    { value: "open", icon: "externalLink", label: text.value.openTextLink },
    { value: "edit", icon: "edit", label: text.value.editLink, disabled: props.editor.state.readOnly },
    { value: "copy", icon: "copy", label: text.value.copyLink, disabled: copying.value },
    { value: "remove", icon: "linkOff", label: text.value.removeLink, disabled: props.editor.state.readOnly },
  ];
});

/** Opens the original address using the same policy as modified clicks in the editor. */
function open(): void {
  if (!current.value?.anchor.target()) { close(); return; }
  try {
    if (openLinkDestination(props.editor.state, props.editor.element.ownerDocument, current.value.url)) close();
    else feedback.value = text.value.openLinkFailed;
  } catch { feedback.value = text.value.openLinkFailed; }
}
/** Copies the address and reports failures without changing document or selection. */
async function copy(): Promise<void> {
  if (!current.value?.anchor.target()) return;
  await writeAddress({
    ownerDocument: props.editor.element.ownerDocument, readValue: () => current.value?.url ?? "", timeout: 2000,
    onSuccess: () => { feedback.value = text.value.linkCopied; },
    onError: () => { feedback.value = text.value.copyLinkFailed; }
  });
}
/** @param event - Public toolbar action targeting the captured occurrence. */
async function execute(event: QuireKitToolbarExecuteEvent): Promise<void> {
  if (event.value === "open") { open(); return; }
  if (event.value === "copy") { await copy(); return; }
  const target = current.value?.anchor.target();
  if (!target || props.editor.state.readOnly) { close(); return; }
  if (event.value === "edit") {
    // Dispose the old portal before the new modal observes focus and outside interactions.
    close(); await nextTick(); emit("edit", target);
  } else if (event.value === "remove") {
    if (props.editor.run(removeMdLink(), target).ok) { close(); await nextTick(); props.editor.focus(); }
    else feedback.value = text.value.rejected;
  }
}
</script>

<template>
  <QuirePopoverRoot :open="!!current" placement="bottom-start" :auto-focus="false" :restore-focus="false"
    @update:open="value => { if (!value) close(); }" @escape-key-down="editor.focus()">
    <QuirePopoverAnchor><span class="md-link-context__anchor" :style="current?.position" /></QuirePopoverAnchor>
    <QuirePopoverContent v-if="current" :portal-target="portal ?? 'body'" padding="none"
      width="min(400px, calc(100vw - 32px))" data-md-link-context :aria-label="text.link">
      <div class="md-link-context qk-layout-row">
        <QuireButton variant="text" class="md-link-context__url qk-layout-grow" :title="displayUrl" :aria-label="`${text.openTextLink}: ${displayUrl}`"
          @pointerdown.prevent @click="open">
          <span class="qk-layout-truncate">{{ displayUrl }}</span>
        </QuireButton>
        <QuireToolbar class="md-link-context__actions" :items="entries" :label="text.link" variant="plain" :mode="narrow ? 'mobile' : 'desktop'"
          overflow="visible" align="start" preserve-focus @execute="execute" />
      </div>
      <p v-if="feedback" role="status" class="md-link-context__feedback qk-layout-caption">{{ feedback }}</p>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
