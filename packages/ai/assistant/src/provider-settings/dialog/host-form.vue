<script setup lang="ts">
import { QuireButton, QuireField, QuireInput } from "@quirekit/ui/vue";
import { ref } from "vue";

const props = defineProps<{
  /** Address already configured. */
  readonly initial: string;
  /** Saving is in progress. */
  readonly busy: boolean;
  /** Save failure to show. */
  readonly error?: string | undefined;
}>();
const emit = defineEmits<{
  /** Connects through the Host at this address. */
  submit: [url: string];
  /** Leaves without saving. */
  cancel: [];
}>();

const url = ref(props.initial);
const problem = ref("");

/** Checks the address before connecting. */
function submit(): void {
  problem.value = /^https?:\/\/[^\s/]+/i.test(url.value.trim()) ? "" : "服务地址需要以 http:// 或 https:// 开头。";
  if (!problem.value) emit("submit", url.value.trim());
}
</script>

<template>
  <div class="qk-ai-host-form">
    <p class="qk-ai-host-form__hint">连接你部署的 QuireKit AI 服务。密钥由服务端保管，浏览器里不存密钥；连接后，服务端开放的模型会出现在模型菜单里。</p>
    <QuireField v-slot="{ controlProps }" label="服务地址" width="100%">
      <QuireInput v-bind="controlProps" v-model="url" width="100%" placeholder="https://ai.example.com" spellcheck="false" data-ai-provider-host-url />
    </QuireField>
    <p v-if="problem || error" class="qk-ai-host-form__error" role="alert">{{ problem || error }}</p>
    <div class="qk-ai-host-form__actions">
      <QuireButton type="button" variant="outline" color="neutral" :disabled="busy" @click="emit('cancel')">取消</QuireButton>
      <QuireButton type="button" color="primary" variant="solid" :busy="busy" @click="submit">连接</QuireButton>
    </div>
  </div>
</template>

<style scoped>
.qk-ai-host-form { display: flex; flex-direction: column; gap: 14px; }
.qk-ai-host-form__hint { margin: 0; color: var(--qk-color-text-tertiary); font-size: var(--qk-type-helper-font-size); }
.qk-ai-host-form__error { margin: -6px 0 0; color: var(--qk-color-danger-text); font-size: var(--qk-type-helper-font-size); }
.qk-ai-host-form__actions { display: flex; justify-content: flex-end; gap: var(--qk-space-inline); }
</style>
