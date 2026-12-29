<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireDialogContent, QuireDialogRoot } from "@quirekit/ui/vue";
import type { SealLibraryItem } from "@quirekit/seal";
import { prepareSeal } from "../../controls/seal/appearance";
import EditorSealForm from "./seal-form.vue";
import SignatureForm from "./signature-form.vue";
import { initialEditorSealDraft, editorSealTitle } from "./draft";
import type { EditorSealDraft, EditorSealLibraryDraft, EditorSignatureFont, EditorSignatureFormHandle } from "./types";

const props = defineProps<{
  /** Signature or seal to create. */ kind: "signature" | "seal";
  /** Product language. */ locale: string;
  /** Document owning the host's canvas and loaded fonts. */ ownerDocument?: Document | undefined;
  /** Existing library item when editing. */ item?: SealLibraryItem | undefined;
  /** Host-loaded handwriting font choices. */ fonts?: readonly EditorSignatureFont[] | undefined;
  /** Persists the draft before the dialog closes. */ saveItem: (draft: EditorSealLibraryDraft) => Promise<void>;
  /** Extra attributes for product-owned popups. */ popupAttributes?: Record<string, unknown>;
}>();
const open = defineModel<boolean>("open", { required: true });
const emit = defineEmits<{ /** Reports successful persistence and any rasterization notice. */ saved: [draft: EditorSealLibraryDraft, notice: string] }>();
const zh = computed(() => props.locale === "zh-CN");
const signature = ref<EditorSignatureFormHandle>();
const seal = shallowRef<EditorSealDraft>(initialEditorSealDraft(props.locale,props.item));
const busy = ref(false), errorText = ref("");
const title = computed(() => editorSealTitle(props.kind,props.locale,!!props.item));
watch(open, value => {
  if (!value) return;
  errorText.value = "";
  seal.value = initialEditorSealDraft(props.locale, props.item);
});

/** Rasterizes the form and awaits the host's durable save before closing it. */
async function save(): Promise<void> {
  if (busy.value) return;
  busy.value = true; errorText.value = "";
  try {
    let draft: EditorSealLibraryDraft, notice = "";
    if (props.kind === "seal") {
      ({draft,notice} = await prepareSeal(seal.value.design, props.ownerDocument ?? document, zh.value));
    } else {
      if (!signature.value) return;
      draft = await signature.value.create();
    }
    await props.saveItem(draft);
    emit("saved", draft, notice);
    open.value = false;
  } catch (error) { errorText.value = error instanceof Error ? error.message : String(error); }
  finally { busy.value = false; }
}
</script>

<template>
  <QuireDialogRoot v-model:open="open" :close-on-escape="!busy" :close-on-interact-outside="!busy">
    <QuireDialogContent v-bind="popupAttributes" :title="title" size="medium" :busy="busy" :error-text="errorText">
      <EditorSealForm v-if="kind === 'seal'" v-model="seal" :locale="locale" v-bind="popupAttributes ? { popupAttributes } : {}" />
      <SignatureForm v-else-if="open" ref="signature" :item="item" :locale="locale" :fonts="fonts" :owner-document="ownerDocument" :disabled="busy" />
      <template #footer>
        <QuireButton variant="text" :disabled="busy" @click="open = false">{{ zh ? "取消" : "Cancel" }}</QuireButton>
        <QuireButton color="primary" variant="solid" :busy="busy" :disabled="busy" @click="save">{{ zh ? "保存" : "Save" }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
