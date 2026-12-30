<script setup lang="ts">
import BoardShare from "./standalone/client/share.vue";
import BoardInvitation from "./standalone/client/invitation.vue";
import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { createTheme, quireIconRegistry, type QuireKitMenuEntry } from "@quirekit/ui";
import { QuireButton, QuireIcon, QuireIconButton, QuireIconProvider, QuireThemeProvider, QuireLocaleProvider, QuireMenu, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import { createWhiteboardDocument, parseWhiteboard, prepareWhiteboardSave, serializeWhiteboard, type WhiteboardDocument } from "@quirekit/whiteboard";
import { drawing, integrations, socketTransport } from "./optional";
import { WhiteboardEditor, type WhiteboardEditorHandle } from "../src/vue";
import { whiteboardErrorMessage } from "../src/locale/resolve";
import type { WhiteboardEditor as Runtime } from "../src/board/types";
const localeKey = "quirekit-whiteboard-demo:locale";
/** @returns Persisted UI preference independently of any drawing source. */
function initialLocale(): string { try { return localStorage.getItem(localeKey) === "en" ? "en" : "zh-CN"; } catch { return "zh-CN"; } }
const locale = ref(initialLocale());
watch(locale, value => { try { localStorage.setItem(localeKey, value); } catch { /* Language changes remain usable without storage. */ } });
const en = computed(() => locale.value === "en");
const failure = shallowRef<unknown>();
const failureText = computed(() => whiteboardErrorMessage(failure.value, locale.value));
const key = "quirekit-whiteboard-demo:v1";
const drafts = { namespace: "whiteboard-demo", documentId: key };
const draftPending = ref(false);
/** @returns Saved source or a fresh independent board. */
function initial(): WhiteboardDocument { try { const text = localStorage.getItem(key); if (text) return parseWhiteboard(text); } catch { /* A storage failure leaves the drawing usable. */ } return createWhiteboardDocument("standalone-whiteboard", "灵感白板"); }
const invited = !!socketTransport && location.hash.startsWith("#board=");
const extensions = [...drawing, ...Object.values(integrations).flatMap(m => m.standaloneNotes ? [m.standaloneNotes(key)] : [])];
const library = {namespace: "whiteboard-demo",search:Object.values(integrations).find(m=>m.standaloneSearch)?.standaloneSearch?.(), extensions: (id:string)=>[...drawing,...Object.values(integrations).flatMap(m=>m.standaloneNotes?[m.standaloneNotes(id)]:[])],
  onPageReady:(runtime:Runtime)=>{(window as Window & { whiteboardFilePage?:Runtime }).whiteboardFilePage=runtime;}};
const live = shallowRef<Runtime>();
const document = invited ? createWhiteboardDocument("guest") : initial();
let baseline = document;
const editor = ref<WhiteboardEditorHandle>(), dark = ref(false), saving = ref(false), status = ref("draft");
const theme = computed(() => createTheme({ scheme: dark.value ? "dark" : "light" }));
const openSwitch = ref<string>();
const switches = computed(() => {
  const appearance = en.value ? "Appearance" : "外观", language = en.value ? "Interface language" : "界面语言";
  const light = en.value ? "Light" : "浅色", night = en.value ? "Dark" : "深色", separator = en.value ? ": " : "：";
  return [{
    id: "theme", icon: dark.value ? "moon" : "sun", label: appearance,
    title: `${appearance}${separator}${dark.value ? night : light}`, select: selectTheme,
    items: [{ value: "theme", kind: "radio-group", label: appearance, selectedValue: dark.value ? "dark" : "light",
      children: [{ value: "light", label: light }, { value: "dark", label: night }] }] satisfies readonly QuireKitMenuEntry[],
  }, {
    id: "locale", icon: "languages", label: language,
    title: `${language}${separator}${en.value ? "English" : "中文"}`, select: selectLocale,
    items: [{ value: "locale", kind: "radio-group", label: language, selectedValue: locale.value,
      children: [{ value: "zh-CN", label: "中文" }, { value: "en", label: "English" }] }] satisfies readonly QuireKitMenuEntry[],
  }];
});
const saveLabel = computed(() => en.value ? "Save locally" : "保存到本机");
const saveFeedback = computed(() => status.value === "saved" ? (en.value ? "Saved locally" : "已保存到本机") :
  status.value === "failed" ? failureText.value : saveLabel.value);
const settings = computed(() => en.value ? "Settings" : "设置");
/** @param value - Selection from the compact combined settings menu. */
function selectSetting(value: string): void {
  if (value === "light" || value === "dark") selectTheme(value);
  else selectLocale(value);
}
/** @param id - Product setting whose menu changed. @param value - Visibility managed by the public menu. */
function setSwitchOpen(id: string, value: boolean | undefined): void {
  if (value) openSwitch.value = id;
  else if (openSwitch.value === id) openSwitch.value = undefined;
}
/** @param value - Selected appearance choice. */
function selectTheme(value: string): void {
  if (value !== "light" && value !== "dark") return;
  openSwitch.value = undefined; dark.value = value === "dark";
}
/** @param value - Selected interface language, independent of drawing content. */
function selectLocale(value: string): void {
  if (value !== "zh-CN" && value !== "en") return;
  openSwitch.value = undefined; locale.value = value;
}
/** Saves editable source and its exact preview through the same boundary as embedded editors. */
async function save(): Promise<void> {
  if (!editor.value || saving.value) return; saving.value = true;
  try {
    const result = await editor.value.snapshot();
    const next = prepareWhiteboardSave(baseline, result.scene, result.preview);
    localStorage.setItem(key, serializeWhiteboard(next));
    baseline = next;
    await editor.value.clearDraft(next);
    status.value = "saved";
  }
  catch (error) { failure.value = error; status.value = "failed"; } finally { saving.value = false; }
}
/** @param runtime - Public adapter used by acceptance tests. */
function ready(runtime: Runtime): void { live.value=runtime; (window as Window & { whiteboardDemo?: Runtime }).whiteboardDemo = runtime; }
onBeforeUnmount(() => { delete (window as Window & { whiteboardDemo?: Runtime }).whiteboardDemo; });
</script>
<template>
  <QuireLocaleProvider :locale="locale"><QuireThemeProvider :theme="theme"><QuireIconProvider :registry="quireIconRegistry">
    <main class="preview" :lang="locale">
      <BoardInvitation v-if="invited" :extensions="drawing" :en="en"/>
      <WhiteboardEditor v-else ai :library="library" :extensions="extensions" ref="editor" :document="document" :drafts="drafts" :theme="theme" :read-only="saving" @ready="ready" @change="status = 'dirty'" @draft-pending="draftPending = $event">
        <template #status>{{ status === "draft" ? (en ? "Local draft" : "本地草稿") : status === "saved" ? (en ? "Saved locally" : "已保存到本机") : status === "dirty" ? (en ? "Unsaved changes" : "有未保存的修改") : failureText }}</template>
        <template #actions>
          <BoardShare v-if="live?.connectRoom && !draftPending" :runtime="live" :en="en"/>
          <div class="preview__switches">
            <!-- The tooltip shares the menu trigger id so its anchor and focus return stay on one icon button. -->
            <QuireTooltipRoot v-for="control in switches" :key="control.id" :trigger-id="`menu:qk-whiteboard-switch-${control.id}:trigger`" :disabled="openSwitch === control.id" :open-delay="420" placement="bottom">
              <QuireMenu :id="`qk-whiteboard-switch-${control.id}`" :items="control.items" :aria-label="control.label" :lang="locale" :open="openSwitch === control.id" placement="bottom-end" min-width="128px" @update:open="setSwitchOpen(control.id, $event)" @select="control.select">
                <template #trigger>
                  <QuireTooltipTrigger as-child>
                    <QuireIconButton :label="control.title" variant="ghost" size="sm"><QuireIcon :name="control.icon" :size="16" /></QuireIconButton>
                  </QuireTooltipTrigger>
                </template>
              </QuireMenu>
              <QuireTooltipContent :content="control.title" />
            </QuireTooltipRoot>
          </div>
          <div class="preview__settings">
            <QuireTooltipRoot :disabled="openSwitch === 'settings'" placement="bottom">
              <QuireMenu :items="switches.flatMap(control => control.items)" :aria-label="settings" :lang="locale"
                :open="openSwitch === 'settings'" @update:open="setSwitchOpen('settings', $event)" @select="selectSetting">
                <template #trigger>
                  <QuireTooltipTrigger as-child>
                    <QuireIconButton :label="settings" variant="ghost"><QuireIcon name="settings" /></QuireIconButton>
                  </QuireTooltipTrigger>
                </template>
              </QuireMenu>
              <QuireTooltipContent :content="settings" />
            </QuireTooltipRoot>
          </div>
          <template v-if="!draftPending">
            <QuireButton class="preview__save" variant="solid" color="primary" :disabled="saving" @click="save">{{ en ? "Save locally" : "保存到本机" }}</QuireButton>
            <QuireTooltipRoot placement="bottom">
              <QuireTooltipTrigger as-child>
                <QuireIconButton class="preview__save-icon" variant="ghost" :label="saveLabel" :data-saved="status === 'saved' || undefined"
                  :disabled="saving" @click="save"><QuireIcon :name="status === 'saved' ? 'check' : status === 'failed' ? 'circleAlert' : 'save'" /></QuireIconButton>
              </QuireTooltipTrigger>
              <QuireTooltipContent :content="saveFeedback" />
            </QuireTooltipRoot>
          </template>
        </template>
      </WhiteboardEditor>
    </main>
  </QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>
</template>
<style>
html,body,#app { margin:0; height:100%; } .preview { height:100dvh; display:flex; flex-direction:column; background:var(--qk-color-surface-page); color:var(--qk-color-text-primary); font-family:var(--qk-type-body-font-family); }
.preview>.qk-whiteboard-editor { min-height:0; flex:1; }
.preview__switches { display:flex; align-items:center; gap:var(--qk-space-inline-tight); }
.preview .preview__settings, .preview .preview__save-icon { display:none; }
@container (max-width: 720px) {
  .preview .preview__save { display:none; }
  .preview .preview__save-icon { display:inline-flex; }
  .preview .preview__switches { display:none; }
  .preview .preview__settings { display:flex; }
  .preview .qk-whiteboard-editor__actions button { min-width:40px; min-height:40px; }
}
@container (max-width: 460px) {
  .preview .qk-whiteboard-editor[data-compact] .qk-whiteboard-editor__actions {gap:2px;}
  .preview .qk-whiteboard-editor[data-compact] .qk-whiteboard-editor__header button {margin-inline:0;}
  .preview .qk-whiteboard-editor[data-compact]:not([data-embedded]) .qk-whiteboard-editor__header {padding-inline:4px;gap:2px;}
}
@container (max-width: 384px) {
  .preview .qk-whiteboard-editor__identity { display:none; }
  .preview .qk-whiteboard-editor__actions { margin-inline-start:auto; }
}
</style>
