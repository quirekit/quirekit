<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { localizeFlowEntries } from "../../locale/projection";
import { computed, watch } from "vue";
import { QuireIcon, QuireToolbar, QuireToolbarAction, QuireToolbarGroup, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { captureFlowAlignment, flowAlignmentRows } from "../../ui/arrange";
import type { FlowFormattingContext } from "../../ui/formatting/types";
import "./styles.css";

const { t, locale } = useFlowMessages();

const props = defineProps<{ /** Public popup scope and current selection projection. */ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as FlowFormattingContext);
const owner = captureFlowAlignment(context.value);
const rows = computed(() => localizeFlowEntries(flowAlignmentRows(context.value.state), locale.value));
/** @param value - Existing geometry command. @param event - Public action activation. Applies only to the selection that opened this panel. */
function execute(value: string, event: MouseEvent): void {
  if (!owner.allows(context.value, props.scope.disabled, value)) return;
  props.scope.execute(value, event);
  props.scope.setExpanded(false);
}
watch(() => owner.current(context.value, props.scope.disabled), valid => {
  if (!valid) props.scope.setExpanded(false);
}, { flush: "sync" });
</script>

<template>
  <QuireToolbar :label="t('对齐与尺寸')" align="start" overflow="visible">
    <div class="qk-flow-alignment qk-layout-form">
      <section v-for="row in rows" :key="row.value" class="qk-flow-alignment__section qk-layout-field-tight">
        <strong>{{ row.label }}</strong>
        <QuireToolbarGroup :label="row.label">
          <QuireToolbarAction v-for="item in row.items" :key="item.value" :label="item.label" v-bind="item.text === undefined ? {} : { text: item.text }"
            :disabled="scope.disabled || item.disabled === true" @activate="execute(item.value, $event)">
            <template v-if="item.icon" #default><QuireIcon :name="item.icon" /></template>
          </QuireToolbarAction>
        </QuireToolbarGroup>
        <p v-if="row.value === 'dimensions'">{{ t('采用选中图形的最大宽高') }}</p>
      </section>
    </div>
  </QuireToolbar>
</template>
