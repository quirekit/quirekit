<script setup lang="ts">
import { QuireField, QuireInput, QuireSegmented } from "@quirekit/ui/vue";
import { computed } from "vue";
import { useProviderText } from "./messages";

defineProps<{
  /** Server origin shown in the form. */
  address: string;
  /** Use the paired tab instead of a permanent key. */
  extension: boolean;
  /** Managed credentials cannot use a local tab. */
  managed: boolean;
}>();
const emit = defineEmits<{
  /** Clear stale credentials before changing servers. */
  address: [value: string];
  /** Switch between mutually exclusive credential sources. */
  mode: [extension: boolean];
}>();
const t = useProviderText();
const modes = computed(() => [{ value: "tab", label: t("connectTabMode") }, { value: "key", label: t("apiKey") }]);
</script>

<template>
  <QuireField v-if="!managed" :label="t('connectAuth')" width="100%">
    <QuireSegmented :model-value="extension ? 'tab' : 'key'" :items="modes" :label="t('connectAuth')"
      @update:model-value="emit('mode', $event === 'tab')" />
  </QuireField>
  <QuireField v-slot="{ controlProps }" :label="t('serviceUrl')" width="100%">
    <QuireInput v-bind="controlProps" :model-value="address" width="100%" :placeholder="extension ? 'http://192.168.1.100' : 'https://ai.example.com'"
      spellcheck="false" @update:model-value="emit('address', $event)" />
  </QuireField>
  <p v-if="/^http:/i.test(address.trim())" class="qk-ai-webui-warning" role="status">
    {{ extension ? t('connectWarning')
      : t('keyWarning') }}
  </p>
  <div v-if="extension" class="qk-ai-webui-guide">
    <strong>{{ t('connectTitle') }}</strong>
    <ol>
      <li>{{ t('connectServer') }}</li>
      <li>{{ t('connectTab') }}</li>
    </ol>
    <span>{{ t('connectKeep') }}</span>
  </div>
</template>
