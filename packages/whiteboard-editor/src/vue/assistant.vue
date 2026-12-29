<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { QuireAlert, QuireImage, QuireSkeleton, QuireButton, QuireIconButton, QuireIcon } from "@quirekit/ui/vue";
import type { QuireKitTheme } from "@quirekit/ui";
import type { WhiteboardEditor } from "../board/types";
import type { WhiteboardAssistant, WhiteboardProposal } from "../assistant/types";
import { whiteboardAssistantFailure } from "../assistant/startup";
import { chatModule } from "./assistant-modules";
import { createWhiteboardAssistant } from "../assistant/task";
import { useWhiteboardMessages } from "./messages";

const props = defineProps<{ open: boolean; runtime: WhiteboardEditor; theme: QuireKitTheme }>();
const emit = defineEmits<{ close: []; retry: []; finish: [] }>();
const { locale, text } = useWhiteboardMessages();
const result = shallowRef<HTMLElement>();
const pending = ref(false);
const host = ref<HTMLElement>(),
  candidate = shallowRef<WhiteboardProposal>(),
  conflict = ref(false),
  failed = ref<ReturnType<typeof whiteboardAssistantFailure>>();
let task: WhiteboardAssistant | undefined,
  dead = false,
  release: (() => void) | undefined;
onMounted(async () => {
  const el = host.value!,
    ownerDocument = el.ownerDocument;
  const element = ownerDocument.createElement("div");
  result.value = element;
  try {
    const [{ createQuireAiProviderHost, mountQuireAiDocumentPanel, createQuireAiProviderSettings }] = await Promise.all([
      chatModule.open(),
      createWhiteboardAssistant(props.runtime, ownerDocument, value => {
        candidate.value = value;
        conflict.value = false;
      }).then(next => {
        if (dead) next.destroy();
        else task = next;
      })
    ]);
    if (dead || !task) return;
    const storage = ownerDocument.defaultView!.localStorage;
    const provider = createQuireAiProviderHost({ ownerDocument, storage }, createQuireAiProviderSettings);
    release = provider.destroy;
    const panel = mountQuireAiDocumentPanel({
      ownerDocument,
      storage,
      settings: provider.settings,
      connection: provider.connection,
      createDocument: task.createDocument,
      startPage: task.startPage,
      maxModelTurns: task.maxModelTurns,
      theme: props.theme,
      locale: locale.value === "en" ? "en" : "zh-CN",
      onError: error => {
        if (!dead) failed.value = whiteboardAssistantFailure(error);
      },
      onPendingChange: value => { pending.value = value; },
      onClose: () => emit("close")
    });
    provider.mounted.add(() => panel.reconnect());
    el.append(panel.element);
    const stop = watch([locale, () => props.theme, candidate], () =>
      panel.update({ locale: locale.value === "en" ? "en" : "zh-CN", theme: props.theme,
        operationResult: candidate.value ? { operationId: candidate.value.operationId, element } : undefined })
    );
    release = () => {
      stop();
      panel.destroy();
      provider.destroy();
    };
  } catch (error) {
    if (!dead) failed.value = whiteboardAssistantFailure(error);
  }
});
onBeforeUnmount(() => {
  dead = true;
  release?.();
  task?.destroy();
});
/** Keep the reviewed version attached until explicitly accepted. */
function apply(): void {
  if (candidate.value && task?.apply(candidate.value)) emit("finish");
  else conflict.value = true;
}
</script>
<template>
  <aside class="qk-whiteboard-assistant" :hidden="!open" :aria-label="text.assistant">
    <div class="qk-whiteboard-assistant__startup" :data-failed="failed || undefined">
      <div class="qk-whiteboard-assistant__title">
        <QuireIcon name="bot" />Quire AI
        <QuireIconButton :label="text.aiClose" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton>
      </div>
      <QuireAlert v-if="failed" color="danger" role="alert" :description="text[failed]">
        <template #actions
          ><QuireButton @click="emit('retry')">{{ text.aiRetry }}</QuireButton></template
        >
      </QuireAlert>
      <div v-else class="qk-whiteboard-assistant__loading" role="status" :aria-label="text.aiLoading">
        <QuireSkeleton width="58%" height="20px" /><QuireSkeleton width="84%" /><QuireSkeleton width="68%" />
        <QuireSkeleton height="96px" />
      </div>
    </div>
    <Teleport v-if="candidate && result" :to="result">
      <div class="qk-whiteboard-assistant__review">
        <QuireImage :src="candidate.preview" :alt="text.exportPreview" preview width="100%" />
        <QuireAlert v-if="conflict" role="alert" :description="text.aiConflict" />
        <div class="qk-whiteboard-assistant__actions">
          <QuireButton variant="ghost" :disabled="pending" @click="emit('finish')">{{ text.aiDiscard }}</QuireButton>
          <QuireButton variant="solid" color="primary" :disabled="pending || conflict" @click="apply">{{ candidate.newPage ? text.aiInsert : text.aiApply }}</QuireButton>
        </div>
      </div>
    </Teleport>
    <div ref="host" class="qk-whiteboard-assistant__chat" />
  </aside>
</template>
