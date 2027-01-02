<script setup lang="ts">
import { EditorUIHostSlot, EditorUISideToggle } from "@quirekit/editor-ui/vue/workspace";
import { resolveEditorEmbedding } from "@quirekit/editor-ui/workspace";
import { useBlockLocale } from "./localization/use-locale";
import "@quirekit/whiteboard-editor/styles.css";
import "@quirekit/mind-editor/styles.css";
import "@quirekit/flow-editor/styles.css";
import { EditorUIFloatingPanel, provideEditorUIOverlayHost } from "@quirekit/editor-ui/vue";
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { ownBlockTheme } from "../ui/theme";
import { blockBrand, blockWorkspaceTheme, observeBlockWorkspace, focusBlockEnd, blockViewMenu, blockModeControl } from "../ui/workspace";
import { quireIconRegistry } from "@quirekit/ui";
import { createQuireKitToaster, QuireToaster, provideQuireOverlayHost, QuireOverlayProvider, QuireButton, QuireIcon, QuireIconButton, QuireIconProvider, QuireThemeProvider, QuireMenu, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent, useQuireKitTheme, useQuireKitLocale } from "@quirekit/ui/vue";
import type { BlockEditorProps, BlockEditorSlots } from "./types";
import { useBlockEditorState } from "./use-editor-state";
import { bindBlockNavigation } from "../sections/links";
import { useReadingOutline } from "./outline/use-reading";
import BlockLanguage from "./localization/language.vue";
import BlockMediaTools from "./media/host.vue";
import { blockSearchShortcut } from "../ui/toolbar/search";
import BlockSearch from "./search/panel.vue";
import BlockRail from "./blocks/rail.vue";
import BlockMarquee from "./blocks/marquee.vue";
import BlockSuggestions from "./insert/suggestions.vue";
import BlockFiles from "./files/menu.vue";
import BlockToolbar from "./toolbar/toolbar.vue";
import BlockDataViews from "./data-view/host.vue";
import BlockCodeViews from "./code/host.vue";
import BlockQuickToolbar from "./toolbar/quick.vue";
import BlockListMarkerMenu from "./lists/marker-menu.vue";
import BlockSelectionToolbar from "./selection/toolbar.vue";
import BlockLinks from "./links/host.vue";
import BlockContainers from "./containers/host.vue";
import BlockInlineContentHost from "./inline-content/host.vue";
import BlockMathHost from "./math/host.vue";
import BlockRichContentHost from "./rich-content/host.vue";

const { t, localize, locale:language } = useBlockLocale();

const props = defineProps<BlockEditorProps>();
const embedding = computed(() => resolveEditorEmbedding(props.embedded));
defineSlots<BlockEditorSlots>();
const locale = useQuireKitLocale();
const emit = defineEmits<{
  /** Host title update. */
  "update:title": [title: string];
  /** Document changed; content is intentionally not serialized. */
  change: [];
}>();
const { format, headings, outlineOpen, editable, undo, redo, head, statistics, setOutlineOpen, toggleEditable, count, navigate: navigateCaret } =
  useBlockEditorState(props.instance, () => emit("change"));
const mode = computed(() => blockModeControl(language.value, editable.value));
const host = ref<HTMLElement>();
const viewport = ref<HTMLElement>();
const documentOverlay = ref<HTMLElement>();
const workspaceOverlay = ref<HTMLElement>();
const toaster = createQuireKitToaster({ placement: "bottom-end", duration: 4000, max: 1 });
/** Shows command feedback without changing the document selection. @param message - Result of the explicit toolbar action. */
function showFeedback(message: string): void {
  toaster.remove();
  toaster.create({ description: t(message), type: "info" });
}
provideEditorUIOverlayHost({ host: documentOverlay, viewport });
provideQuireOverlayHost({ target: () => workspaceOverlay.value, strategy: "absolute" });
onBeforeUnmount(bindBlockNavigation(props.instance.editor, showFeedback));
const searchOpen = ref(false);
const replaceOpen = ref(false);
const fullWidth = ref(false);
const focusMode = ref(false);
const reading = useReadingOutline(props.instance.editor, viewport, headings,
  computed(() => !editable.value && outlineOpen.value && !focusMode.value));
/** @param pos - Heading chosen in the visible outline. */
function navigate(pos: number): void {
  if (editable.value) navigateCaret(pos);
  else {
    const id = props.instance.editor.state.doc.nodeAt(pos)?.attrs.blockId;
    if (id) props.instance.editor.commands.navigateBlockLink?.(id);
    reading.navigate(pos);
  }
}
const hasSearch = typeof props.instance.editor.commands.setSearchQuery === "function";
const hasBlocks = typeof props.instance.editor.commands.insertBlockAt === "function";
/** Opens a scoped search panel without intercepting embedded editors or form fields. @param event - Workspace key input. */
function workspaceKey(event: KeyboardEvent): void {
  const mode = blockSearchShortcut(props.instance.editor, host.value, event);
  if (mode) { replaceOpen.value = mode === "replace"; searchOpen.value = true; }
}
/** Closes transient highlights and returns to the existing document selection. */
function closeSearch(): void { searchOpen.value = false; props.instance.editor.commands.focus(); }
/** @param event - Product-owned blank space press. */
function focusDocumentEnd(event: PointerEvent): void { focusBlockEnd(props.instance.editor, host.value, event); }
const inheritedTheme = useQuireKitTheme();
const localScheme = ref<"dark" | "light">();
const dark = computed({
  get: () => (localScheme.value ?? inheritedTheme?.value.scheme) === "dark",
  set: value => { localScheme.value = value ? "dark" : "light"; }
});
const theme = computed(() => blockWorkspaceTheme(inheritedTheme?.value, dark.value ? "dark" : "light"));
let releaseTheme: (() => void) | undefined;
onMounted(() => { if (host.value) releaseTheme = ownBlockTheme(host.value, () => theme.value); });
onBeforeUnmount(() => releaseTheme?.());
const currentHeading = computed(() => editable.value
  ? headings.value.reduce<number | undefined>((current, item) => item.pos <= head.value ? item.pos : current, undefined)
  : reading.current.value);
const assistantOpen = ref(false);
const assistantMounted = ref(false);
const assistantButton = ref<InstanceType<typeof EditorUISideToggle>>();
const compact = ref(false);
const outlineButton = ref<HTMLElement>();
/** Keep the running conversation mounted when the panel is hidden. */
function toggleAssistant(): void {
  assistantOpen.value = !assistantOpen.value;
  if (assistantOpen.value) {
    assistantMounted.value = true;
    if (!wide) setOutlineOpen(false);
  }
}
/** Restore the right launcher after a close from inside the panel. */
function closeAssistant(): void {
  assistantOpen.value = false;
  void nextTick(() => assistantButton.value?.focus());
}
/** Restore keyboard access to the collapsed outline in the document area. */
function collapseOutline(): void {
  setOutlineOpen(false);
  void nextTick(() => outlineButton.value?.querySelector("button")?.focus({ preventScroll: true }));
}
const shell = ref<HTMLElement>();
const touchToolbar = ref(false);
let wide = false;
let releaseLayout: (() => void) | undefined;
onMounted(() => {
  props.instance.mount(host.value!);
  releaseLayout = observeBlockWorkspace(shell.value!, (narrow, touch, isWide) => {
    wide = isWide;
    compact.value = narrow;
    touchToolbar.value = touch;
  }, setOutlineOpen);
});
onBeforeUnmount(() => { toaster.remove(); releaseLayout?.(); props.instance.unmount(); });
</script>

<template>
  <QuireThemeProvider :theme="theme">
    <QuireIconProvider :registry="quireIconRegistry">
      <BlockInlineContentHost :editor="instance.editor" />
      <BlockMathHost :editor="instance.editor" />
      <BlockRichContentHost :editor="instance.editor" :editable="editable" />
      <QuireOverlayProvider :target="documentOverlay" strategy="absolute">
        <BlockDataViews :editor="instance.editor" />
        <BlockCodeViews :editor="instance.editor" :compact="compact" />
        <BlockContainers :editor="instance.editor" :compact="compact" />
      </QuireOverlayProvider>
      <section ref="shell" :lang="locale" class="qk-block-editor qk-scrollbars qk-type-body" :data-editable="editable" :data-compact="compact || undefined" :class="{ 'is-full-width': fullWidth, 'is-focus-mode': focusMode }" @keydown="workspaceKey" :aria-label="t('Block Editor 文档工作区')">
        <header v-if="embedding.header" class="qk-block-editor__header" :data-embedded="embedding.embedded || undefined">
          <div class="qk-block-editor__identity">
            <BlockFiles :embedding="embedding" :editor="instance.editor" :title="title" :editable="editable" @title="emit('update:title', $event)" @feedback="showFeedback" />
          <div v-if="compact && !outlineOpen && !focusMode" ref="outlineButton" class="qk-block-editor__outline-trigger">
            <QuireIconButton :label="t('展开目录')" :title="t('展开目录')" variant="ghost" size="sm" @mousedown.prevent @click="setOutlineOpen(true)">
              <QuireIcon name="documentOutline" />
            </QuireIconButton>
          </div>
            <template v-if="!embedding.embedded">
            <!-- QuireKit mark shared with Classic and the website: Q shell, ruled lines and quill on the brand tile. -->
            <span class="qk-block-editor__brand" aria-hidden="true"><svg :viewBox="blockBrand.viewBox" focusable="false">
              <path :d="blockBrand.text" fill="none" stroke="currentColor" stroke-width=".65" stroke-linecap="round" />
              <path :d="blockBrand.outline" fill="none" stroke="currentColor" stroke-width="1.4" />
              <path :d="blockBrand.nib" fill="currentColor" />
            </svg></span>
            <span class="qk-block-editor__product">QuireKit <span>Block</span></span>
            <span class="qk-block-editor__header-divider">/</span>
            <span class="qk-block-editor__filename">{{ title || t('未命名文档') }}</span>
            </template>
            <EditorUIHostSlot v-if="embedding.start" :mount="embedding.start" />
          </div>
          <div class="qk-block-editor__actions">
            <QuireIconButton v-if="!embedding.embedded" :label="t(dark ? '切换浅色' : '切换深色')" variant="ghost" @click="dark = !dark"><QuireIcon :name="dark ? 'sun' : 'moon'" /></QuireIconButton>
            <QuireTooltipRoot placement="bottom">
              <QuireTooltipTrigger as-child>
                <QuireIconButton :label="mode.label" size="sm" variant="ghost" @click="toggleEditable"><QuireIcon :name="mode.icon" /></QuireIconButton>
              </QuireTooltipTrigger>
              <QuireTooltipContent :content="mode.tooltip" />
            </QuireTooltipRoot>
            <QuireMenu :items="localize(blockViewMenu(fullWidth, focusMode))"
              @select="value => { if (value === 'width') fullWidth = !fullWidth; if (value === 'focus') focusMode = !focusMode; }">
              <template #trigger><QuireIconButton :label="t('文档视图')" variant="ghost"><QuireIcon name="slidersHorizontal" /></QuireIconButton></template>
            </QuireMenu>
            <EditorUISideToggle v-if="compact && $slots.assistant && !focusMode" inline ref="assistantButton" icon="bot" :label="t('AI 助手')" :active="assistantOpen" @toggle="toggleAssistant" />
            <slot name="header-actions" />
            <BlockLanguage v-if="!embedding.embedded" :instance="instance" />
            <EditorUIHostSlot v-if="embedding.end" :mount="embedding.end" />
          </div>
        </header>
        <div v-show="!focusMode && embedding.header" class="qk-block-editor__toolbar">
          <BlockToolbar :compact="touchToolbar" :editor="instance.editor" :format="format" :editable="editable" :undo="undo" :redo="redo" @search="searchOpen = !searchOpen; replaceOpen = true" @feedback="showFeedback" />
        </div>
        <EditorUIFloatingPanel v-if="shell && viewport && hasSearch" :open="searchOpen" :root="shell" :viewport="viewport"
          :title="t('查找替换')" :close-label="t('关闭查找')" @close="closeSearch">
          <BlockSearch :editor="instance.editor" :editable="editable" :replace="replaceOpen" />
        </EditorUIFloatingPanel>
        <BlockSuggestions v-if="host" @feedback="showFeedback" :editor="instance.editor" :root="host" />
        <BlockLinks v-if="host" :editor="instance.editor" :root="host" :editable="editable" />
        <BlockListMarkerMenu v-if="host" :editor="instance.editor" :root="host" :editable="editable" />
        <div class="qk-block-editor__body" data-qk-chat-resize>
        <div class="qk-block-editor__workspace" :class="{ 'is-outline-open': outlineOpen }">
          <aside v-if="outlineOpen" class="qk-block-editor__outline" :aria-label="t('文档目录')">
            <div class="qk-block-editor__outline-label">{{ t("文档目录") }}<QuireIconButton inline class="qk-panel-close" :label="t('收起目录')" @click="collapseOutline"><QuireIcon name="panelLeftClose" /></QuireIconButton></div>
            <nav :aria-label="t('章节')">
              <QuireButton v-for="item in headings" :key="item.pos" variant="ghost" class="qk-block-editor__outline-item"
                :style="{ paddingInlineStart: `${12 + (item.level - 1) * 12}px` }" :aria-current="currentHeading === item.pos ? 'location' : undefined"
                @click="navigate(item.pos)">{{ item.node.textContent || t('未命名标题') }}</QuireButton>
              <p v-if="!headings.length" class="qk-block-editor__empty-outline">{{ t("添加标题后，章节会显示在这里") }}</p>
            </nav>
          </aside>
          <div v-if="!compact && !outlineOpen && !focusMode" ref="outlineButton" class="qk-block-editor__outline-reveal">
            <QuireIconButton :label="t('展开目录')" :title="t('展开目录')" variant="ghost" size="sm" @mousedown.prevent @click="setOutlineOpen(true)">
              <QuireIcon name="documentOutline" />
            </QuireIconButton>
          </div>
          <main ref="viewport" class="qk-block-editor__scrollport" @pointerdown.self="focusDocumentEnd">
            <div class="qk-block-editor__scroll-content" @pointerdown.self="focusDocumentEnd">
            <article class="qk-block-editor__document" @pointerdown.self="focusDocumentEnd">
              <template v-if="!embedding.embedded">
              <div class="qk-block-editor__document-label qk-type-helper"><QuireIcon name="fileText" :size="16" /> {{ t("文档") }}</div>
              <input class="qk-block-editor__title qk-type-page-title" :aria-label="t('文档标题')" :value="title" :placeholder="t('未命名文档')" :readonly="!editable"
                @input="emit('update:title', ($event.target as HTMLInputElement).value)" />
              <div class="qk-block-editor__subtitle qk-type-helper">{{ editable ? t('让想法自然展开。输入 / 插入内容块。') : t('阅读模式 · 内容已锁定') }}</div>
              </template>
              <div ref="host" class="qk-block-editor__content qk-prose qk-prose--compact" @pointerdown.self="focusDocumentEnd" />
            </article>
            <div ref="documentOverlay" class="qk-block-editor__document-overlays" data-block-document-overlays />
            </div>
            <BlockRail v-if="viewport && hasBlocks && editable" :editor="instance.editor" :viewport="viewport" @feedback="showFeedback" />
            <BlockMarquee v-if="viewport && hasBlocks" :editor="instance.editor" :viewport="viewport" />
          </main>
          <BlockMediaTools v-if="viewport" :editor="instance.editor" :viewport="viewport" :editable="editable" />
          <BlockSelectionToolbar v-if="viewport" :editor="instance.editor" :compact="compact" />
          <BlockQuickToolbar v-if="viewport && !searchOpen" :compact="compact" :editor="instance.editor" :viewport="viewport" :format="format" :editable="editable" :undo="undo" :redo="redo" @feedback="showFeedback" />
          <slot v-if="viewport" name="tools" :editor="instance.editor" :editable="editable" :viewport="viewport" />
        </div>
        <aside v-if="$slots.assistant && assistantMounted" v-show="assistantOpen && !focusMode" class="qk-editor-assistant qk-block-editor__assistant" :aria-label="t('AI 助手')">
          <slot name="assistant" :editor="instance.editor" :theme="theme" :locale="instance.locale" :close="closeAssistant" />
        </aside>
        <EditorUISideToggle v-if="$slots.assistant && !focusMode && !compact" ref="assistantButton" icon="bot" :label="t('AI 助手')" :active="assistantOpen" @toggle="toggleAssistant" />
        </div>
        <div ref="workspaceOverlay" class="qk-block-editor__workspace-overlays" data-block-workspace-overlays />
        <Teleport v-if="workspaceOverlay" :to="workspaceOverlay"><QuireToaster :toaster="toaster" /></Teleport>
        <footer class="qk-block-editor__footer">
          <span>{{ editable ? t('选中文字，开始排版') : t('只读') }}</span>
          <QuireButton size="xs" variant="ghost" @click="count">{{ statistics || t('字数统计') }}</QuireButton>
        </footer>
      </section>
    </QuireIconProvider>
  </QuireThemeProvider>
</template>
