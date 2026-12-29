<script setup lang="ts">
import { QuireButton, QuireField, QuireInput } from "@quirekit/ui/vue";
import { ref } from "vue";
import { useProviderText } from "./messages";
import { validProviderHost } from "./model/presentation";
import "./styles.css";

const t = useProviderText();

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
  problem.value = validProviderHost(url.value) ? "" : t("hostUrlInvalid");
  if (!problem.value) emit("submit", url.value.trim());
}
</script>

<template>
  <div class="qk-ai-host-form">
    <p class="qk-ai-host-form__hint">{{ t('hostHelp') }}</p>
    <QuireField v-slot="{ controlProps }" :label="t('serviceUrl')" width="100%">
      <QuireInput v-bind="controlProps" v-model="url" width="100%" placeholder="https://ai.example.com" spellcheck="false" data-ai-provider-host-url />
    </QuireField>
    <p v-if="problem || error" class="qk-ai-host-form__error" role="alert">{{ problem || error }}</p>
    <div class="qk-ai-host-form__actions">
      <QuireButton type="button" variant="outline" color="neutral" :disabled="busy" @click="emit('cancel')">{{ t('cancel') }}</QuireButton>
      <QuireButton type="button" color="primary" variant="solid" :busy="busy" @click="submit">{{ t('connect') }}</QuireButton>
    </div>
  </div>
</template>
