<script setup lang="ts">
import type { QuireKitIconSize, QuireKitMenuEntry } from "@quirekit/ui";
import FileTrigger from "./file-trigger.vue";
import { QuireMenu, QuireThemeProvider } from "@quirekit/ui/vue";
import { computed, ref, watch } from "vue";
import { joinHostFileItems, selectHostFileItem } from "../../workspace/embedding";
import type { ResolvedEditorEmbedding } from "../../workspace/types";
import { fileDirectory } from "./file-directory";

const props = defineProps<{
  /** File menu and trigger name. */
  label: string;
  /** Product commands, permission state and localized copy. */
  items: readonly QuireKitMenuEntry[];
  /** Embedding setting of the editor. Commands the host adds join the menu and return to the host. */
  embedding?: Pick<ResolvedEditorEmbedding, "fileItems" | "onFileSelect">;
  /** Localized action for returning from a format or language panel. */
  backLabel?: string;
  /** Menu width for the available space. */
  width?: string;
  /** Optional touch target icon size. */
  iconSize?: QuireKitIconSize;
  /** Host focus ownership markers on the trigger button. */
  triggerProps?: Record<string, unknown>;
}>();
const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{ select: [value: string] }>();
const compact = ref(false);
const menuTheme = computed(() => compact.value ? { components: { Menu: { itemHeight: "44px" } } } : {});
const path = ref<string[]>([]);
let highlighted: string | null = null;
const entries = computed(() => {
  // A host without Vue state is read again on every opening.
  void open.value;
  return joinHostFileItems(props.items, props.embedding);
});
const directory = computed(() => compact.value && open.value
  ? fileDirectory(entries.value, path.value, props.backLabel ?? props.label)
  : undefined);
const rows = computed(() => directory.value?.rows ?? entries.value);
watch(open, visible => {
  if (!visible) {
    highlighted = null;
    path.value = [];
  }
});
watch(() => directory.value?.depth, depth => {
  if (depth !== undefined && depth < path.value.length) path.value = path.value.slice(0, depth);
});

/** Choose a presentation at entry, leaving the active level undisturbed on resize.
 * @param event Pointer or keyboard activation of the trigger.
 */
function prepare(event: PointerEvent | KeyboardEvent): void {
  if (open.value) return;
  const el = event.currentTarget as HTMLElement;
  const width = el.closest("header")?.clientWidth || el.ownerDocument.documentElement.clientWidth;
  compact.value = ("pointerType" in event && event.pointerType === "touch") || width > 0 && width < 640;
}

/** @param value Selected product command or a compact directory navigation key. */
function select(value: string): void {
  const view = directory.value;
  if (view?.depth && value === view.back) path.value.pop();
  else if (view?.branches.has(value)) path.value.push(value);
  else if (!selectHostFileItem(value, props.embedding)) emit("select", value);
}

/** @param value Current keyboard or pointer target in the active panel. */
function rememberHighlight(value: string | null): void {
  highlighted = value;
}

/** @param event Keep back navigation inside the single panel on narrow keyboard hosts. */
function navigate(event: KeyboardEvent): void {
  const view = directory.value;
  if (!view) return;
  if (event.key === "ArrowRight" && highlighted && view.branches.has(highlighted)) {
    event.preventDefault();
    event.stopPropagation();
    path.value.push(highlighted);
    highlighted = null;
  } else if (view.depth && (event.key === "ArrowLeft" || event.key === "Escape")) {
    event.preventDefault();
    event.stopPropagation();
    path.value.pop();
    highlighted = null;
  }
}
</script>

<template>
  <QuireThemeProvider :surface="false" :overrides="menuTheme">
    <QuireMenu v-model:open="open" :items="rows" :aria-label="label" :width="width ?? 'auto'"
      v-bind="width ? {} : { minWidth: compact ? 272 : 224 }" :max-width="compact ? 336 : 304"
      @highlight-change="rememberHighlight" @keydown.capture="navigate" @select="select">
      <template #trigger>
        <FileTrigger v-bind="triggerProps" :label="label" :icon-size="iconSize"
          @pointerdown.capture="prepare" @keydown.capture="prepare" />
      </template>
    </QuireMenu>
  </QuireThemeProvider>
</template>
