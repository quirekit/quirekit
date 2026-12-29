<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from "vue";
import type { MsfeEditor, MsfeTarget } from "@quirekit/msfe-core";
import { useClipboardAction, QuireButton, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot, QuireToolbar } from "@quirekit/ui/vue";
import type { QuireKitToolbarExecuteEvent } from "@quirekit/ui";
import { useMdOverlayTarget } from "../overlays/context";
import { mdEditorMessages } from "../messages";
import type { MdEditorLocale } from "../types";
import { applyMdLinkAction, bindMdLinkContext, mdDisplayUrl, mdLinkActions } from "./context";
import type { MdLinkContext } from "./types";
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
const current = shallowRef<MdLinkContext | null>(null), feedback = shallowRef("");
let close:() => void;
watch(() => [props.editor,props.enabled] as const, ([editor,enabled],_old,cleanup) => {
  if (!enabled) return;
  const binding = bindMdLinkContext(editor,next => {
    current.value = next; feedback.value = ""; emit("update:open",!!next);
  });
  close = binding.close;
  cleanup(binding.dispose);
},{immediate:true,flush:"sync"});
const displayUrl = computed(() => current.value ? mdDisplayUrl(current.value) : "");
const { copy:writeAddress, copying } = useClipboardAction(() => current.value);
const entries = computed(() => current.value ? mdLinkActions(props.locale,props.editor.state.readOnly,copying.value) : []);
/** @param event - Public toolbar action targeting the captured occurrence. */
async function execute(event: Pick<QuireKitToolbarExecuteEvent,"value">): Promise<void> {
  const context = current.value;
  if (!context) return;
  const action = applyMdLinkAction(props.editor,context,event.value,writeAddress);
  const result = action instanceof Promise ? await action : action;
  if (result === "focus") { await nextTick(); props.editor.focus(); return; }
  if (context !== current.value) return;
  if (typeof result !== "string") { close(); await nextTick(); emit("edit", result.target); }
  else if (result === "close") close();
  else feedback.value = text.value[result];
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
          @pointerdown.prevent @click="execute({value:'open'})">
          <span class="qk-layout-truncate">{{ displayUrl }}</span>
        </QuireButton>
        <QuireToolbar class="md-link-context__actions" :items="entries" :label="text.link" variant="plain" :mode="narrow ? 'mobile' : 'desktop'"
          overflow="visible" align="start" preserve-focus @execute="execute" />
      </div>
      <p v-if="feedback" role="status" class="md-link-context__feedback qk-layout-caption">{{ feedback }}</p>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
