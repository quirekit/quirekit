<script setup lang="ts">
import { QuireButton, QuireTag } from "@quirekit/ui/vue";
import { describeEditorSealBinding } from "./binding-summary";
import "./styles.css";

defineProps<{
  /** Language of the built-in labels. Defaults to Chinese. */ locale?: string | undefined;
  /** Whether a usable certificate is bound to this appearance. */ bound: boolean;
  /** Whether that certificate belongs to a test provider. */ test?: boolean | undefined;
  /** Certificate holder as reported by its provider. */ holder?: string | undefined;
  /** Display value for the validity end. */ validTo?: string | undefined;
  /** Whether a certificate can be requested from this workspace. */ canBind?: boolean | undefined;
  /** Whether an existing binding is removable. */ canUnbind?: boolean | undefined;
  /** Whether this item's binding request is pending. */ busy?: boolean | undefined;
  /** Whether another operation blocks changes for this item. */ disabled?: boolean | undefined;
}>();
const emit = defineEmits<{
  /** Requests binding through the current document's provider. */ bind: [];
  /** Removes the credential association with this appearance. */ unbind: [];
}>();
</script>

<template>
  <div class="qk-editor-seal-binding qk-layout-field-tight qk-layout-break">
    <QuireTag size="sm">{{ describeEditorSealBinding({ bound, test }, locale ?? "zh-CN") }}</QuireTag>
    <span v-if="holder">{{ holder }}</span>
    <span v-if="validTo">{{ validTo }}</span>
    <QuireButton v-if="canUnbind" variant="text" size="xs" :disabled="disabled || busy" @click="emit('unbind')">{{ locale === "en" ? "Unbind certificate" : "解除绑定" }}</QuireButton>
    <QuireButton v-if="!bound && canBind" variant="soft" size="xs" :disabled="disabled" :busy="busy" @click="emit('bind')">{{ locale === "en" ? "Bind certificate" : "绑定证书" }}</QuireButton>
  </div>
</template>
