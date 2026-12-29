<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireSwitch, QuireTextarea, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController } from "../../types";
import { chatPreferenceForm, chatTools } from "../../session/choices/tools";

const props = defineProps<{
  /** Active workspace. */
  readonly controller: AiChatController;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const open = defineModel<boolean>("open", { required: true });
const form = computed(() => chatPreferenceForm(props.controller.options, props.locale));
const preferences = ref(form.value.read());
const notice = ref("");
watch([open, () => form.value.scope], ([value]) => {
  if (!value) return;
  notice.value = "";
  preferences.value = form.value.read();
});

/** Save only explicitly authored preferences. */
function save(): void { notice.value = form.value.save(preferences.value); }
</script>

<template>
  <QuireDialogRoot v-model:open="open">
    <QuireDialogContent :title="chatTools(locale).preferences.label" :width="540" height="auto">
      <div class="qk-ai-chat__library">
        <QuireField width="100%" :label="form.personal">
          <template #default="{ controlProps }">
            <QuireTextarea v-bind="controlProps" v-model="preferences.personal" width="100%" :rows="2" :maxlength="600" :placeholder="form.personalHint" />
          </template>
        </QuireField>
        <QuireField v-if="form.scope" width="100%" :label="form.scoped">
          <template #default="{ controlProps }">
            <QuireTextarea v-bind="controlProps" v-model="preferences.project" width="100%" :rows="2" :maxlength="600" :placeholder="form.scopedHint" />
          </template>
        </QuireField>
        <QuireTypography as="div" variant="helper">{{ form.disclosure }}</QuireTypography>
        <QuireSwitch v-if="form.showParallel" v-model:checked="preferences.parallel"
          :label="form.parallel" :description="form.cost" />
      </div>
      <template #footer>
        <QuireTypography v-if="notice" role="status" variant="helper">{{ notice }}</QuireTypography>
        <QuireButton variant="soft" color="primary" @click="save">{{ form.submit }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
