<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireIcon, QuireMenuItem, QuireMenuSeparator, QuireMenuGroup } from "@quirekit/ui/vue";
import { EditorUIBlockInsertSearch } from "@quirekit/editor-ui/vue/block-rail";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { ClassicEditorBlockInsertionTarget, ClassicEditorInsertItemContribution } from "@classic/types";
import type { ClassicEditorShellModel } from "../../../types";
import { ClassicEditorInsertCatalog } from "@classic/runtime/insert";
import { selectVisibleClassicEditorContributions } from "../../../contribution/visibility";
import type { useBlockTypes } from "../use-block-types";
import Picker from "./picker.vue";

const props = defineProps<{
  /** Current mounted product. */
  model: ClassicEditorShellModel;
  /** Immutable destination captured on opening this panel. */
  target: ClassicEditorBlockInsertionTarget;
  /** Existing feature-owned paragraph presets. */
  types: ReturnType<typeof useBlockTypes>["types"]["value"];
  /** Parent panel owner. */
  parentId: string;
  /** Document overlay host. */
  portalTarget?: HTMLElement | undefined;
}>();
const emit = defineEmits<{ /** Completed insertion closes its entire menu branch. */ close: [] }>();
const query = ref("");
const busy = ref(false);
const model = computed(() => ({ ...props.model, context: props.model.context && { ...props.model.context, blockInsertion: props.target } }));
const english = computed(() => props.model.locale === "en");
const definitions = computed(() => model.value.context ? selectVisibleClassicEditorContributions(
  model.value.context.instance.registry.contributions, model.value.context, "insert-item"
) : []);
const catalog = computed(() => new ClassicEditorInsertCatalog({ items: definitions.value }));
const resolved = computed(() => model.value.context ? catalog.value.resolve(model.value.context, { locale: props.model.locale, value: query.value }) : []);
const presets = computed(() => props.types.filter(item => !query.value.trim() || `${item.label} ${item.value}`.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())));
const entries = computed<readonly QuireKitToolbarEntry[]>(() => [
  ...presets.value.map(item => ({ kind: "action" as const, value: item.value, label: item.label, tooltip: item.label, icon: item.icon,
    disabled: busy.value || !item.node || !model.value.context?.editor.can().insertBlockAt({ ...props.target, content: item.node }) })),
  ...resolved.value.filter(item => definition(item.definition.id)?.quick).map(item => ({ kind: "action" as const,
    value: item.definition.id, label: item.label, tooltip: item.label, ...(item.definition.action.icon ? { icon: item.definition.action.icon } : {}), disabled: busy.value || !item.canExecute }))
]);
const groups = computed(() => [
  { id: "general", label: english.value ? "General" : "通用", items: resolved.value.filter(item => !definition(item.definition.id)?.quick && item.definition.group !== "control") },
  { id: "control", label: english.value ? "Content controls" : "内容控件", items: resolved.value.filter(item => item.definition.group === "control") }
].filter(group => group.items.length));
/** @param id - Retained item identity, used only for matching. @returns The exact installed definition. */
function definition(id: string): ClassicEditorInsertItemContribution | undefined { return definitions.value.find(item => item.id === id); }
/** @param item - Feature definition. @returns Theme-owned accent. */
function color(item: ClassicEditorInsertItemContribution): string {
  return item.color === "primary" ? "var(--qk-color-action-text)" : `var(--qk-color-${item.color ?? "info"}-text)`;
}
/** @param value - Existing typed action or paragraph preset selected by the user. */
async function insert(value: string): Promise<void> {
  const context = model.value.context;
  if (!context || busy.value) return;
  busy.value = true;
  try {
    const preset = props.types.find(item => item.value === value), item = definition(value);
    const handled = preset?.node ? context.editor.commands.insertBlockAt({ ...props.target, content: preset.node })
      : item ? await catalog.value.execute(item, context) : false;
    if (handled) { emit("close"); context.editor.view.focus(); }
  } finally { busy.value = false; }
}
</script>

<template>
  <EditorUIBlockInsertSearch v-model:query="query" :entries="entries" :english="english" :empty="!entries.length && !groups.length" @select="insert">
    <QuireMenuSeparator v-if="entries.length && groups.length" />
    <QuireMenuGroup v-for="group in groups" :key="group.id" :label="group.label">
      <template v-for="item in group.items" :key="item.definition.id">
        <Picker v-if="definition(item.definition.id)?.toolbar" :definition="definition(item.definition.id)!" :model="model"
          :label="item.label" :color="color(definition(item.definition.id)!)" :disabled="busy || !item.canExecute" :parent-id="parentId" :portal-target="portalTarget" />
        <QuireMenuItem v-else :value="item.definition.id" :disabled="busy || !item.canExecute" :close-on-select="false" @select="insert(item.definition.id)">
          <template #leading><QuireIcon :name="item.definition.action.icon" :style="{ color: color(definition(item.definition.id)!) }" /></template>{{ item.label }}
        </QuireMenuItem>
      </template>
    </QuireMenuGroup>
  </EditorUIBlockInsertSearch>
</template>
