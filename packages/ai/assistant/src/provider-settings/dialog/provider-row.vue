<script setup lang="ts">
import { QuireButton, QuirePopconfirm } from "@quirekit/ui/vue";
import ProviderLogo from "./provider-logo.vue";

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
      <ProviderLogo :logo="logo" :label="label" />
      <span class="qk-ai-provider-row__name">{{ label }}</span>
      <span class="qk-ai-provider-row__dot" :data-tone="status.tone" />
      <span v-if="status.text" class="qk-ai-provider-row__status" :data-tone="status.tone">{{ status.text }}</span>
      <span class="qk-ai-provider-row__actions">
        <QuireButton v-if="!open" type="button" size="sm" variant="outline" color="neutral" @click="emit('edit')">编辑</QuireButton>
        <QuirePopconfirm v-if="!open" :title="`删除 ${label}？`" :description="removeDescription" confirm-label="删除" danger
          :confirm-action="async () => { await remove(); return true; }">
          <QuireButton type="button" size="sm" variant="ghost" color="danger">删除</QuireButton>
        </QuirePopconfirm>
      </span>
    </div>
    <div v-if="open" class="qk-ai-provider-row__body"><slot /></div>
  </li>
</template>

<style scoped>
.qk-ai-provider-row { border-radius: var(--qk-radius-group); background: var(--qk-color-surface-raised); box-shadow: 0 0 0 1px var(--qk-color-border-subtle); }
.qk-ai-provider-row__head { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 12px 0 16px; }
.qk-ai-provider-row__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--qk-type-compact-font-size); font-weight: 500; }
.qk-ai-provider-row__dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--qk-color-border-strong); }
.qk-ai-provider-row__dot[data-tone="ok"] { background: var(--qk-color-success-solid); }
.qk-ai-provider-row__dot[data-tone="error"] { background: var(--qk-color-danger-solid); }
.qk-ai-provider-row__status { flex: none; margin-inline-start: -4px; color: var(--qk-color-text-tertiary); font-size: var(--qk-type-helper-font-size); }
.qk-ai-provider-row__status[data-tone="ok"] { color: var(--qk-color-success-text); }
.qk-ai-provider-row__status[data-tone="error"] { color: var(--qk-color-danger-text); }
.qk-ai-provider-row__actions { display: flex; align-items: center; gap: 4px; margin-inline-start: auto; }
.qk-ai-provider-row__body { padding: 4px 16px 16px; }
</style>
