import { createApp, h, ref } from "vue";
import {
  QuireAttachments, QuireChatComposer, QuireChatRichInput, QuireChoicePicker, QuireCommandPaletteDialog, QuireCommentDraft, QuireIconProvider, QuireStatistic, QuireThemeProvider
} from "@quirekit/ui/vue";
import { quireIconRegistry } from "@quirekit/ui/shared";
import { themes } from "./document";
import { choices, commandSearch, directory, revisions, service } from "./task-service";

const events = ref([]);
const open = ref(false);
const count = ref(999);
const people = directory();
const busy = ref(false), draft = ref(""), rich = ref(""), tokens = ref([]);
const { reply, ...handlers } = service(event => events.value.push(event));
createApp(() => h(QuireIconProvider, { registry: quireIconRegistry }, () => h(QuireThemeProvider, { theme: themes.dark }, () => [
  h(QuireChoicePicker, { ...choices, ...handlers, open: open.value, "onUpdate:open": value => { open.value = value; } },
    { trigger: () => h("button", "Pick") }),
  h("button", { onClick: () => { open.value = false; } }, "Close host"),
  h("button", { onClick: reply }, "Reply"),
  h("output", events.value.join(",")),
  h(QuireAttachments, { items: revisions, onAction: ({ attachmentId }) => {
    events.value.push(attachmentId);
    count.value++;
  } }),
  h(QuireStatistic, { title: "下载次数", value: count.value, reserveValue: 1000, suffix: "次" }),
  h(QuireCommentDraft, { autofocus: false, mentions: people.find, onSubmit: body => events.value.push(body) }),
  h("button", { onClick: people.release }, "Finish lookup"),
  h(QuireChatComposer, { label: "Chat", modelValue: draft.value, "onUpdate:modelValue": value => { draft.value = value; },
    busy: busy.value, onSubmit: () => { busy.value = true; }, onStop: () => { busy.value = false; } }),
  h(QuireChatRichInput, { label: "References", modelValue: rich.value, "onUpdate:modelValue": value => { rich.value = value; },
    tokens: tokens.value, "onUpdate:tokens": value => { tokens.value = value; }, resolveCandidates: () => [{ key: "item", label: "Document" }] }),
  h(QuireCommandPaletteDialog, { ...commandSearch, onSelect: item => events.value.push(item.key) }, { trigger: () => h("button", "查找"), footer: () => "按 Esc 取消" })
]))).mount("#vue");
