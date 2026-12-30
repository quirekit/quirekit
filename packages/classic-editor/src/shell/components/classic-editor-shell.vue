<script setup lang="ts">
import { computed, ref, shallowRef, toRef, useId } from "vue";
import { useClassicEditorCommandBar } from "../composables/use/command-bar";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../types";
import { EditorUIHostSlot } from "@quirekit/editor-ui/vue/workspace";
import { resolveEditorEmbedding } from "@quirekit/editor-ui/workspace";
import { QuireButton } from "@quirekit/ui/vue";
import ClassicEditorProductPopmenu from "./classic-editor-product-popmenu.vue";
import ClassicEditorBehaviorSurfaces from "./classic-editor-behavior-surfaces.vue";
import ClassicEditorDocumentServiceFeedback
  from "./classic-editor-document-service-feedback.vue";
import ClassicEditorRibbon from "./classic-editor-ribbon.vue";
import ClassicEditorCommandStrip from "./command-strip/command-strip.vue";
import ClassicEditorTitleBar from "./classic-editor-title-bar.vue";
import ClassicEditorWorkspaceWidgets from "./classic-editor-workspace-widgets.vue";
import ClassicEditorProductSwitches from "./classic-editor-product-switches.vue";
import ClassicEditorQuickActions from "./title-bar/quick-actions.vue";
import ClassicEditorTaskNavigation from "./title-bar/task-navigation.vue";
import ClassicEditorZoom from "./status-bar/zoom.vue";
import ClassicEditorSidebarRail from "./sidebar-rail.vue";
import ClassicEditorSidebarReveal from "./sidebar-reveal.vue";
import ClassicEditorSidebarResize from "./sidebar-resize.vue";
import ClassicEditorDocumentLoading from "./document-loading.vue";

/** Root shell component inputs. */
interface ClassicEditorShellProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
}

const props = defineProps<ClassicEditorShellProps>();
const model = toRef(props, "model");
const embedding = computed(() => resolveEditorEmbedding(props.model.options.embedded));
const rootElement = ref<HTMLElement>();
const commandPanelId = `qk-command-panel-${useId()}`;
const { locale, message } = useClassicEditorShellContributions(model);
const {
  activeTab,
  commandBarGroups,
  commandStripGroups,
  preview,
  ribbonTabs,
  selectTab
} = useClassicEditorCommandBar(model);
/** Bottom host where the ribbon presents itself as the compact edit bar. */
const mobileHost = shallowRef<HTMLElement | null>(null);
/** Top-bar host where the ribbon places undo and redo in the compact layout. */
const mobileHistoryHost = shallowRef<HTMLElement | null>(null);
const feedbackStatusHost = shallowRef<HTMLElement | null>(null);
/** Closes overlapping compact panels without moving document selection. */
function closeMobilePanels(): void {
  props.model.context?.ui.closeSidebar("left");
  props.model.context?.ui.closeSidebar("right");
  props.model.context?.ui.closeSidebar("document");
}
const mobilePanelOpen = computed(() => {
  const state = props.model.context?.ui.state;
  return props.model.compact && !!state && (state.leftSidebar.visible || state.rightSidebar.visible || state.documentSidebar.visible);
});
const backend = computed(() => props.model.context?.backend ?? props.model.backend);
const rulerVisible = computed(() => props.model.context?.ui.state.rulerVisible ?? props.model.options.ruler);
// The template reads this flag, not the context: a replaced context alone must not rerender the shell.
const mounted = computed(() => props.model.context !== undefined);
</script>

<template>
  <section
    ref="rootElement"
    class="qk-classic-editor qk-scrollbars"
    data-preset="classic"
    :data-backend="backend"
    :lang="locale"
  >
      <header v-show="embedding.header" class="qk-classic-editor__header">
        <ClassicEditorTaskNavigation
          :active-tab="activeTab"
          :model="model"
          :ribbon-tabs="ribbonTabs"
          :command-panel-id="commandPanelId"
          @update:active-tab="selectTab"
        >
          <template #left>
            <ClassicEditorTitleBar :model="model" />
            <ClassicEditorQuickActions :model="model" :groups="preview ? [] : commandBarGroups" />
            <div v-if="model.compact" ref="mobileHistoryHost" class="qk-classic-editor__mobile-history" />
            <ClassicEditorSidebarRail v-if="model.compact" :model="model" />
            <EditorUIHostSlot v-if="model.compact && embedding.end" :mount="embedding.end" />
          </template>
          <template #right>
            <ClassicEditorProductSwitches v-if="!embedding.embedded" :model="model" :locale="locale" />
            <EditorUIHostSlot v-if="!model.compact && embedding.end" :mount="embedding.end" />
          </template>
        </ClassicEditorTaskNavigation>
        <ClassicEditorRibbon
          v-if="!preview"
          :model="model"
          :active-tab="activeTab"
          :ribbon-tabs="ribbonTabs"
          :command-bar-groups="commandBarGroups"
          :command-panel-id="commandPanelId"
          :mobile-host="mobileHost"
          :mobile-history-host="mobileHistoryHost"
        />
        <section
          v-else
          :id="commandPanelId"
          class="qk-classic-editor__ribbon"
          data-command-renderer="typed-preview"
          role="tabpanel"
        >
          <ClassicEditorCommandStrip
            :model="model"
            :active-tab="activeTab"
            :tabs="ribbonTabs"
            :groups="commandStripGroups"
          />
        </section>
        <ClassicEditorDocumentServiceFeedback :model="model" :root="rootElement" :status-host="feedbackStatusHost" />
      </header>

      <div class="qk-classic-editor__document-region">
        <QuireButton v-if="mobilePanelOpen" variant="text" class="qk-classic-editor__mobile-panel-dismiss"
          :aria-label="message('close')" @click="closeMobilePanels"><span class="qk-classic-editor__sr-only">{{ message('close') }}</span></QuireButton>
        <aside
          class="qk-classic-editor__sidebar qk-classic-editor__sidebar--left"
          data-qk-classic-sidebar="left"
        >
          <ClassicEditorSidebarResize :model="model" />
        </aside>
        <main
          class="qk-classic-editor__center"
          :data-ruler="rulerVisible ? 'visible' : 'hidden'"
        >
          <div class="qk-classic-editor__workspace-header">
            <div class="qk-classic-editor__ruler" :hidden="!rulerVisible" />
            <ClassicEditorSidebarReveal :model="model" />
            <div class="qk-classic-editor__workspace-toolbar" />
          </div>
          <div
            class="qk-classic-editor__workspace-viewport"
            :aria-label="message('documentPages')"
          >
            <div class="qk-classic-editor__document-scroll-content">
              <div class="qk-classic-editor__canvas-mount" />
              <div
                class="qk-classic-editor__document-overlays"
                data-qk-classic-document-overlays
              />
              <aside
                class="qk-classic-editor__document-sidebar"
                data-qk-classic-sidebar="document-right"
                hidden
              />
            </div>
          </div>
          <ClassicEditorDocumentLoading
            v-if="model.documentLoading || model.stagePending"
            :label="message('documentLoading')"
            :zoom="model.context?.ui.state.zoom ?? 100"
          />
        </main>
        <aside
          class="qk-classic-editor__sidebar qk-classic-editor__sidebar--right"
          data-qk-classic-sidebar="right"
        />
        <ClassicEditorSidebarRail v-if="!model.compact" :model="model" />
      </div>
      <footer
        class="qk-classic-editor__status-bar qk-editor-status-bar"
        :hidden="!model.options.statusBar"
      >
        <div class="qk-classic-editor__status-items" role="status" :aria-label="message('documentStatus')" />
        <div v-if="model.options.statusBar && !model.compact" ref="feedbackStatusHost" class="qk-classic-editor__operation-status-host" />
        <ClassicEditorZoom :model="model" />
      </footer>
    <div v-if="model.compact" ref="mobileHost" class="qk-classic-editor__mobile-edit-bar" />
    <ClassicEditorProductPopmenu :model="model" :root="rootElement" />
    <ClassicEditorBehaviorSurfaces :model="model" :root="rootElement" />
    <ClassicEditorWorkspaceWidgets v-if="mounted" :model="model" />
  </section>
</template>
