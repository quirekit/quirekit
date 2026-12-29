<script setup lang="ts">
import { dataViewMessages } from "../controls/messages";
import { computed, ref } from "vue";
import { createTheme, quireIconRegistry } from "@quirekit/ui";
import { QuireLocaleProvider, useQuireKitLocale, QuireDialogRoot, QuireDialogContent, QuireThemeProvider, QuireIconProvider } from "@quirekit/ui/vue";
import type { DataViewSave } from "@quirekit/data-view";
import type { DataViewDialogOptions } from "../types";
import Workspace from "./workspace.vue";
const props = defineProps<DataViewDialogOptions>();
const inherited = useQuireKitLocale();
const language = computed(() => props.locale ?? inherited.value);
const t = computed(() => dataViewMessages(language.value.startsWith("en")));
const emit = defineEmits<{close: []}>();
const busy = ref(false), error = ref(""), dirty = ref(false);
/** The host must acknowledge the exact target before the task can close.
 * @param save - Complete conditional save.
 */
async function commit(save: DataViewSave): Promise<void> {
  if (busy.value || props.readOnly) return;
  busy.value = true; error.value = "";
  try { const result = await props.request.commit(save); if (result.accepted) emit("close"); else error.value = result.message ?? t.value.documentChanged; }
  catch (failure) { error.value = failure instanceof Error ? failure.message : String(failure); }
  finally { busy.value = false; }
}
</script>
<template>
  <QuireLocaleProvider :locale="language"><QuireThemeProvider :theme="theme ?? createTheme()"><QuireIconProvider :registry="quireIconRegistry"><QuireDialogRoot :open="true" :close-on-escape="!busy && !dirty" :close-on-interact-outside="false" @update:open="!$event && !busy && emit('close')">
    <QuireDialogContent :title="t.dataView" size="max" :portal-target="ownerDocument.body" :show-close="!busy" :error-text="error" class="data-view-dialog">
      <Workspace :value="request.value" :read-only="readOnly" :provider="provider" :busy="busy" @apply="commit" @cancel="emit('close')" @dirty="dirty = $event" />
    </QuireDialogContent>
  </QuireDialogRoot></QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>
</template>
