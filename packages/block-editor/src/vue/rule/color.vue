<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, watch } from "vue";
import { EditorUIColorButton } from "@quirekit/editor-ui/vue";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { createBlockRuleColor } from "../../rule/color";
import type { BlockRuleContext } from "../../rule/types";

const { t } = useBlockLocale();
const props = defineProps<{ /** Public object toolbar renderer context. */ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as BlockRuleContext);
const draft = ref(context.value.target.node.attrs.color as string);
const session = createBlockRuleColor(context.value.editor);
const recent = ref<readonly string[]>([]);
watch(() => props.scope.expanded, open => { if (open) draft.value = session.begin(context.value.target); });
watch(() => context.value.target.node.attrs.color, value => { if (!props.scope.expanded) draft.value = value; });
/** @param color - Selected color, or null for the default. */
function commit(color: string | null): void { recent.value = session.commit(color); }
/** Apply the current color without opening the picker. */
function apply(): void { session.begin(context.value.target); commit(draft.value); }
</script>
<template>
  <EditorUIColorButton :scope="scope" :disclosure-label="t('分隔线颜色选项')" :color="draft"
    :reset-active="context.target.node.attrs.color === session.defaultColor" :recent-colors="recent" :picker-props="{ resetLabel: t('默认颜色') }"
    @preview="draft = $event" @commit="commit" @action="apply" @reset="commit(session.defaultColor)" />
</template>
