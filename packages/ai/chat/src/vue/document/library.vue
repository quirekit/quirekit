<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireIcon, QuireSwitch, QuireIconButton, QuireSpace, QuireTextarea, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController, AiChatSnapshot } from "../../types";
import type { AiChatAttachment } from "../../attachments/types";
import { aiChatAttachmentUrl } from "../../attachments/read";
import { readPreferences, writePreferences } from "../../session/preferences";
import { conversationUsage } from "../usage/conversation";

const props = defineProps<{
  /** Active workspace. */
  readonly controller: AiChatController;
  /** Displayed conversation. */
  readonly snapshot: AiChatSnapshot;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{ preview: [id: string]; attach: [file: AiChatAttachment] }>();
const open = ref(false);
const zh = computed(() => props.locale === "zh-CN");
const title = computed(() => zh.value ? "会话资料与偏好" : "Files and preferences");
const options = props.controller.options;
const scope = options.projectKey ?? options.documentKey;
const preferences = ref(readPreferences(scope));
const busy = ref(false);
const notice = ref("");
const files = computed(() => [...new Map(props.snapshot.messages.flatMap(m => m.attachments ?? []).map(file => [file.id, file])).values()].reverse());
const usage = computed(() => conversationUsage(props.snapshot.messages, options.modelPrices));
let lifetime = new AbortController();
watch(() => props.snapshot.conversationId, () => { open.value = false; });
watch(open, (value, _, cleanup) => {
  if (!value) return;
  notice.value = "";
  preferences.value = readPreferences(scope);
  lifetime = new AbortController();
  const current = lifetime;
  cleanup(() => current.abort());
});

/** @param row - Token report. @returns Weighted input hit rate or unknown. */
function rate(row: { input: number; cacheRead: number }): string {
  return row.input ? Math.round(row.cacheRead * 100 / row.input) + "%" : "—";
}

/** Save only explicitly authored preferences. */
function save(): void {
  notice.value = writePreferences(scope, preferences.value) ? zh.value ? "已保存在此浏览器" : "Saved in this browser"
    : zh.value ? "无法保存，请检查浏览器存储权限" : "Browser storage unavailable";
}

/** @param file - Selected conversation item. @param action - Explicit file action. */
async function manage(file: AiChatAttachment, action: "retain" | "forget" | "reparse" | "remove" | "insert"): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  const signal = lifetime.signal;
  let ok = false;
  try {
    ok = !!await (action === "insert" ? options.insertAttachment?.(file) : props.controller.manageFile?.(file, action, signal));
  } catch { /* Keep the old entry visible if parsing or storage fails. */ }
  finally { busy.value = false; }
  if (signal.aborted) return;
  notice.value = ok ? zh.value ? "已完成" : "Done" : zh.value ? "操作未完成，请检查文件或存储空间" : "Could not complete. Check the file and storage.";
  if (ok && action === "insert") open.value = false;
}
</script>

<template>
  <QuireIconButton :label="title" :title="title" size="sm" variant="ghost" @click="open = true"><QuireIcon name="folder" :size="16" /></QuireIconButton>
  <QuireDialogRoot v-model:open="open">
    <QuireDialogContent :title="title" :width="540" height="auto">
      <div class="qk-ai-chat__library">
        <template v-if="files.length">
          <QuireTypography as="div" variant="helper">{{ zh ? '移除会停止后续引用，已发送给模型的内容无法撤回。' : 'Removal prevents reuse. It cannot recall prior submissions.' }}</QuireTypography>
          <div v-for="file in files" :key="file.id" class="qk-ai-chat__library-group">
            <img v-if="file.kind === 'image'" :alt="file.name" :src="aiChatAttachmentUrl(file)" width="72" />
            <div>{{ file.name }} · {{ Math.ceil(file.size / 1024) }} KB {{ file.parts?.length ? ' · ' + file.parts.length + (zh ? ' 个部分' : ' parts') : '' }}</div>
            <QuireSpace :wrap="true" gap="surfaceCompact">
              <QuireButton v-if="file.kind !== 'image'" size="sm" variant="text" @click="open = false; emit('preview', file.id)">{{ zh ? '查看' : 'Preview' }}</QuireButton>
              <QuireButton v-if="options.attachments !== false" size="sm" variant="text" @click="open = false; emit('attach', file)">{{ zh ? '引用' : 'Attach' }}</QuireButton>
              <QuireButton v-if="options.insertAttachment && file.kind === 'image'" size="sm" variant="soft" :disabled="busy || snapshot.pending" @click="manage(file, 'insert')">{{ zh ? '插入原图' : 'Insert original' }}</QuireButton>
              <QuireButton v-if="file.original && options.conversations" size="sm" variant="text" :disabled="busy || snapshot.pending" @click="manage(file, file.retained ? 'forget' : 'retain')">
                {{ file.retained ? zh ? '取消保留原件' : 'Stop keeping original' : zh ? '本地保留原件' : 'Keep original locally' }}
              </QuireButton>
              <QuireButton v-if="file.original" size="sm" variant="text" :disabled="busy || snapshot.pending" @click="manage(file, 'reparse')">{{ zh ? '重新解析' : 'Reparse' }}</QuireButton>
              <QuireButton size="sm" variant="text" :disabled="busy || snapshot.pending" @click="manage(file, 'remove')">{{ zh ? '移除' : 'Remove' }}</QuireButton>
            </QuireSpace>
          </div>
        </template>
        <QuireField width="100%" :label="zh ? '通用偏好' : 'General preferences'">
          <template #default="{ controlProps }">
            <QuireTextarea v-bind="controlProps" v-model="preferences.personal" width="100%" :rows="2" :maxlength="600" :placeholder="zh ? '此浏览器中的通用偏好' : 'Preferences for this browser'" />
          </template>
        </QuireField>
        <QuireField v-if="scope" width="100%" :label="options.projectKey ? (zh ? '项目偏好' : 'Project preferences') : (zh ? '文档偏好' : 'Document preferences')">
          <template #default="{ controlProps }">
            <QuireTextarea v-bind="controlProps" v-model="preferences.project" width="100%" :rows="2" :maxlength="600" :placeholder="options.projectKey ? (zh ? '当前项目偏好' : 'Project preferences') : (zh ? '当前文档偏好' : 'Document preferences')" />
          </template>
        </QuireField>
        <QuireTypography as="div" variant="helper">{{ zh ? '偏好会随新请求发送给所选模型。清空后保存可停止发送，请勿填写敏感信息。' : 'Preferences go to the selected model with new requests. Save blank to clear. Omit secrets.' }}</QuireTypography>
        <QuireSwitch v-if="options.parallelPlanning && scope" v-model:checked="preferences.parallel"
          :label="zh ? '允许大任务并行' : 'Allow parallel work'" :description="zh ? '可能增加模型用量' : 'May increase model usage'" />
        <div v-for="group in usage" :key="group.id" class="qk-ai-chat__library-group">
          <div>{{ group.id || (zh ? '历史模型' : 'Previous model') }} · {{ group.turns }} {{ zh ? '轮' : 'turns' }}</div>
          <div v-if="group.totals.reported">{{ zh ? '输入 / 输出' : 'In / out' }} {{ group.totals.input }} / {{ group.totals.output }} · {{ zh ? '用量报告' : 'Reports' }} {{ group.totals.reported }}/{{ group.requests }}</div>
          <QuireTypography v-else as="div" variant="helper">{{ zh ? '模型未返回用量' : 'No usage reported' }}</QuireTypography>
          <div v-if="group.totals.reported">{{ zh ? '首轮 / 追问缓存命中' : 'First / later cache hit' }} {{ rate(group.first) }} / {{ rate(group.later) }}</div>
          <div>{{ zh ? '失败轮次 / 工具错误' : 'Turn / tool failures' }} {{ group.failures }} / {{ group.totals.failures }} <span v-if="group.p95 != null"> · P95 {{ (group.p95 / 1000).toFixed(1) }}s</span></div>
          <div v-if="group.price != null">{{ zh ? '预估费用' : 'Estimated cost' }} {{ group.price.toFixed(5) }} {{ group.currency }}</div>
        </div>
      </div>
      <template #footer>
        <QuireTypography v-if="notice" role="status" variant="helper">{{ notice }}</QuireTypography>
        <QuireButton variant="soft" color="primary" @click="save">{{ zh ? '保存偏好' : 'Save preferences' }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
