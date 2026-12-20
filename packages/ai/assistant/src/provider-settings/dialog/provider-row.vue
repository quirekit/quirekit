<script setup lang="ts">
import { QuireButton, QuirePopconfirm } from "@quirekit/ui/vue";
import ProviderLogo from "./provider-logo.vue";
import { useProviderText } from "./messages";
import "./styles.css";

const t = useProviderText();

defineProps<{
  /** Provider mark. */
  readonly logo?: string | undefined;
  /** Provider name. */
  readonly label: string;
  /** Status dot and optional words beside the name. */
  readonly status: { readonly tone: "ok" | "error" | "idle"; readonly text?: string | undefined };
  /** The row's form is shown inside the card. */
  readonly open: boolean;
  /** Sentence under the removal question. */
  readonly removeDescription: string;
  /** Removes the provider; rejects with a sentence to show. */
  readonly remove: () => Promise<void>;
}>();
const emit = defineEmits<{
  /** Opens the row's form. */
  edit: [];
}>();
</script>

<template>
  <li class="qk-ai-provider-row" :data-open="open || undefined" data-ai-provider-row>
    <div class="qk-ai-provider-row__head">
      <div class="qk-ai-provider-row__identity qk-layout-row">
        <ProviderLogo :logo="logo" :label="label" />
        <span class="qk-ai-provider-row__name qk-layout-truncate">{{ label }}</span>
        <span class="qk-ai-provider-row__dot" :data-tone="status.tone" />
      </div>
      <span v-if="status.text" class="qk-ai-provider-row__status" :data-tone="status.tone">{{ status.text }}</span>
      <span v-if="!open" class="qk-ai-provider-row__actions qk-layout-row-tight">
        <QuireButton type="button" size="sm" variant="outline" color="neutral" @click="emit('edit')">{{ t('edit') }}</QuireButton>
        <QuirePopconfirm :title="t('deleteTitle', label)" :description="removeDescription" :confirm-label="t('remove')" danger
          :confirm-action="async () => { await remove(); return true; }">
          <QuireButton type="button" size="sm" variant="ghost" color="danger">{{ t('remove') }}</QuireButton>
        </QuirePopconfirm>
      </span>
    </div>
    <div v-if="open" class="qk-ai-provider-row__body"><slot /></div>
  </li>
</template>
