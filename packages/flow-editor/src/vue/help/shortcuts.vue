<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { QuireDialogContent, QuireDialogRoot, QuireDialogTrigger, QuireIcon, QuireIconButton, QuireKbd } from "@quirekit/ui/vue";
import { flowShortcutColumns } from "../../ui/help/catalog";
import { platformKeys } from "../../locale/keys";
import "./shortcuts.css";

const { t } = useFlowMessages();

defineProps<{
  /** Prevents opening while the native input method owns the workspace. */ disabled: boolean;
}>();
</script>

<template>
  <QuireDialogRoot lazy-mount unmount-on-exit>
    <QuireDialogTrigger as-child>
      <QuireIconButton :label="t('快捷键与操作')" size="sm" :disabled="disabled" class="qk-flow-shortcuts-trigger"><QuireIcon name="keyboard" /></QuireIconButton>
    </QuireDialogTrigger>
    <QuireDialogContent :title="t('快捷键与操作')" :description="t('点击画布后使用编辑快捷键；输入文字时，按键由文本框处理。')" size="large">
      <div class="qk-flow-shortcuts qk-layout-panel">
        <div v-for="(column, index) in flowShortcutColumns" :key="index" class="qk-flow-shortcuts__column qk-layout-panel">
          <section v-for="group in column" :key="group.title" :aria-label="t(group.title)">
            <h3>{{ t(group.title) }}</h3>
            <dl>
              <div v-for="item in group.items" :key="item.label" class="qk-flow-shortcuts__row qk-layout-row">
                <dt>{{ t(item.label) }}</dt>
                <dd>
                  <template v-for="(keys, alternative) in item.keys" :key="keys.join('-')">
                    <span v-if="alternative" class="qk-flow-shortcuts__or">{{ t('或') }}</span>
                    <QuireKbd :keys="keys.map(key => platformKeys(t(key)))" />
                  </template>
                  <span v-if="item.gesture" class="qk-flow-shortcuts__gesture">{{ t(item.gesture) }}</span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
      <template #status><span>{{ t('⌘ 为 Mac 的 Command 键；Windows / Linux 使用 Ctrl。只读或锁定时，修改操作不可用。') }}</span></template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
