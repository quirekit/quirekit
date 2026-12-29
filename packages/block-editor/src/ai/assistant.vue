<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createQuireAiProviderSettings, mountQuireAiDocumentPanel, createQuireAiProviderHost,
  type QuireAiDocumentPanel } from "@quirekit/ai-assistant";
import "@quirekit/ai-chat/styles.css";
import type { BlockAssistantContext } from "../vue/types";
import { createBlockAssistantOptions } from "./model";

const props = defineProps<{
  /** Current editor, appearance and close action supplied by the workspace. */
  context: BlockAssistantContext;
}>();
const host = ref<HTMLElement>();
let panel: QuireAiDocumentPanel | undefined;
let provider: ReturnType<typeof createQuireAiProviderHost> | undefined;
onMounted(() => {
  const ownerDocument = host.value!.ownerDocument;
  const storage = ownerDocument.defaultView!.localStorage;
  provider = createQuireAiProviderHost({ownerDocument, storage, reconnect: () => panel?.reconnect()}, createQuireAiProviderSettings);
  panel = mountQuireAiDocumentPanel({
    ownerDocument, storage, theme: props.context.theme, locale: props.context.locale,
    settings: provider.settings, connection: provider.connection,
    ...createBlockAssistantOptions(props.context.editor), onClose: () => props.context.close()
  });
  host.value!.append(panel.element);
});
watch([() => props.context.theme, () => props.context.locale], ([theme, locale]) => panel?.update({ theme, locale }));
onBeforeUnmount(() => { panel?.destroy(); provider?.destroy(); });
</script>

<template>
  <div ref="host" class="h-full min-h-0" />
</template>
