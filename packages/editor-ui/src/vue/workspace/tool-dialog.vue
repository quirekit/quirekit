<script setup lang="ts">
import { computed } from "vue";
import type { QuireKitDialogLength, QuireKitDialogSize } from "@quirekit/ui/shared";
import { QuireDialogRoot, QuireDialogContent, QuireDrawerRoot, QuireDrawerContent, useQuireNarrowLayout } from "@quirekit/ui/vue";
import { editorToolDialogBreakpoint } from "../../workspace/tools";

const props = withDefaults(defineProps<{
  /** Controlled visibility. */ open: boolean;
  /** Accessible, visible tool title. */ title: string;
  /** Supporting text underneath the heading. */ description?: string;
  /** Style hook on the desktop dialog or the body of a bottom sheet. */ surfaceClass?: string;
  /** Desktop preset. */ size?: QuireKitDialogSize;
  /** Desktop width override. */ width?: QuireKitDialogLength;
  /** Desktop height override. */ height?: QuireKitDialogLength;
  /** Prevents dismissal while applying a task. */ busy?: boolean;
  /** Allow interacting with the document during a desktop search. */ nonModal?: boolean;
  /** Hide the top-right close button when the task provides its own exit. */ showClose?: boolean;
  /** Whether clicking the backdrop may close the task. */ closeOnInteractOutside?: boolean;
  /** Whether Esc may close the task. */ closeOnEscape?: boolean;
  /** Disable for an editor that restores its own selection. */ restoreFocus?: boolean;
  /** Validation message below the form fields. */ errorText?: string;
  /** Owner for embedded surfaces, including an iframe. */ themeRoot?: HTMLElement;
}>(), { size:"medium", showClose:true, closeOnEscape:true, restoreFocus:true });
const emit = defineEmits<{
  /** Controlled dismissal request. */
  "update:open": [open: boolean];
  /** Focus can safely move back to the editor after the surface leaves. */
  exitComplete: [];
}>();
const target = computed(() => props.open ? props.themeRoot ?? (typeof document === "undefined" ? null : document.documentElement) : null);
const narrow = useQuireNarrowLayout(target, editorToolDialogBreakpoint);
const root = computed(() => ({
  open:props.open, restoreFocus:props.restoreFocus, closeOnEscape:!props.busy && props.closeOnEscape,
  closeOnInteractOutside:!props.busy && props.closeOnInteractOutside
}));
const surface = computed(() => ({
  title:props.title, showClose:!props.busy && props.showClose,
  ...(props.description && {description:props.description}), ...(props.themeRoot && {portalTarget:props.themeRoot})
}));
const dialog = computed(() => ({
  ...surface.value, size:props.size, busy:props.busy, showBackdrop:!props.nonModal, errorText:props.errorText ?? "",
  ...(props.width !== undefined && {width:props.width}), ...(props.height !== undefined && {height:props.height})
}));
/** @param value - The surface reports open changes without committing a draft. */
function update(value: boolean): void {
  if (!props.busy && value !== props.open) emit("update:open",value);
}
</script>

<template>
  <QuireDrawerRoot v-if="narrow" v-bind="root" side="bottom" :drag-enabled="false" @update:open="update" @exit-complete="emit('exitComplete')">
    <QuireDrawerContent v-bind="surface" size="large">
      <div v-if="surfaceClass" :class="surfaceClass"><slot /></div>
      <slot v-else />
      <div v-if="errorText" role="alert">{{ errorText }}</div>
      <template v-if="$slots.footer" #footer><slot name="footer" /></template>
    </QuireDrawerContent>
  </QuireDrawerRoot>
  <QuireDialogRoot v-else v-bind="root" :modal="!nonModal" :trap-focus="!nonModal" :prevent-scroll="!nonModal" @update:open="update" @exit-complete="emit('exitComplete')">
    <QuireDialogContent v-bind="dialog" :class="surfaceClass">
      <slot />
      <template v-if="$slots.footer" #footer><slot name="footer" /></template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
