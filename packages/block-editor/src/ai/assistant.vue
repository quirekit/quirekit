<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createQuireAiProviderSettings, mountQuireAiDocumentPanel, resolveQuireAiModelConnection,
  type QuireAiDocumentPanel, type QuireAiProviderSettingsHandle } from "@quirekit/ai-assistant";
import "@quirekit/ai-chat/styles.css";
import type { BlockAssistantContext } from "../vue/types";
import { createBlockAiDocument } from "./document";

const props = defineProps<{
  /** Current editor, appearance and close action supplied by the workspace. */
  context: BlockAssistantContext;
}>();
const host = ref<HTMLElement>();
let panel: QuireAiDocumentPanel | undefined;
let settings: QuireAiProviderSettingsHandle | undefined;
onMounted(() => {
  const ownerDocument = host.value!.ownerDocument;
  const storage = ownerDocument.defaultView!.localStorage;
  settings = createQuireAiProviderSettings({
    ownerDocument, storage: { local: storage }, defaultHostUrl: "", reconnect: () => panel?.reconnect()
  });
  panel = mountQuireAiDocumentPanel({
    ownerDocument, settings, storage, theme: props.context.theme, locale: props.context.locale,
    connection: () => {
      const selected = settings?.connection;
      return resolveQuireAiModelConnection({
        ...(selected?.mode === "browser" ? { browserCatalog: selected.catalog } : {}),
        ...(selected?.mode === "host" ? { hostUrl: selected.hostUrl } : {})
      });
    },
    createDocument: ({ authorizeWrite }) => createBlockAiDocument(props.context.editor, () => authorizeWrite().review),
    maxModelTurns: 24, onClose: () => props.context.close()
  });
  host.value!.append(panel.element);
});
watch([() => props.context.theme, () => props.context.locale], ([theme, locale]) => panel?.update({ theme, locale }));
onBeforeUnmount(() => { panel?.destroy(); settings?.destroy(); });
</script>

<template>
  <div ref="host" class="h-full min-h-0" />
</template>
