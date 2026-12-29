<script setup lang="ts">
import { classicSwitch } from "../product/switches";
import { QuireIcon, QuireIconButton, QuireMenu, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import type { ClassicEditorLocale } from "@classic/types";
import { computed, toRef } from "vue";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import { useClassicThemePreference } from "../composables/use/theme-preference";
import { useClassicEditorOverlay } from "../overlays/registry";
import type { ClassicEditorShellModel } from "../types";

/** Reactive inputs required by the product configuration switches. */
interface ClassicEditorProductSwitchesProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
  /** Active product interface locale. */
  readonly locale: ClassicEditorLocale;
}

const props = defineProps<ClassicEditorProductSwitchesProps>();
const { message } = useClassicEditorShellContributions(toRef(props, "model"));
const appearance = useClassicThemePreference(toRef(props, "model"));
// Ark owns outside-pointer, Escape and focus return. Classic only coordinates
// exclusivity with the remaining product surfaces and releases ownership on unmount.
const dismissal = { dismissOnOutsidePointer: () => false, dismissOnEscape: () => false };
const backendOverlay = useClassicEditorOverlay("backend-select", undefined, undefined, undefined, dismissal);
const localeOverlay = useClassicEditorOverlay("locale-select", undefined, undefined, undefined, dismissal);
const themeOverlay = useClassicEditorOverlay("theme-select", undefined, undefined, undefined, dismissal);
const backend = computed(() => props.model.context?.backend ?? props.model.backend);
const themeMenu = useSwitchMenu("theme", () => appearance.preference.value);
const backendMenu = useSwitchMenu("backend", () => backend.value, () => message("renderingBackend"));
const localeMenu = useSwitchMenu("locale", () => props.locale, () => message("interfaceLanguage"));
const themeContentProps = computed(() => ({ ...themeOverlay.ownerAttributes, lang: props.locale }));
const backendContentProps = computed(() => ({ ...backendOverlay.ownerAttributes, lang: props.locale }));
const localeContentProps = computed(() => ({ ...localeOverlay.ownerAttributes, lang: props.locale }));
/** @param value - Optional controlled menu visibility from the public Menu. */
const setThemeOpen = (value: boolean | undefined): void => themeOverlay.setVisible(value === true);
/** @param value - Optional controlled menu visibility from the public Menu. */
const setBackendOpen = (value: boolean | undefined): void => backendOverlay.setVisible(value === true);
/** @param value - Optional controlled menu visibility from the public Menu. */
const setLocaleOpen = (value: boolean | undefined): void => localeOverlay.setVisible(value === true);
const switches = computed(() => [{
  id: "theme",
  icon: themeMenu.value.icon,
  menu: themeMenu.value,
  contentProps: themeContentProps.value,
  overlay: themeOverlay,
  setOpen: setThemeOpen,
  select: selectTheme
}, {
  id: "backend",
  icon: backendMenu.value.icon,
  menu: backendMenu.value,
  contentProps: backendContentProps.value,
  overlay: backendOverlay,
  setOpen: setBackendOpen,
  select: selectBackend
}, {
  id: "locale",
  icon: localeMenu.value.icon,
  menu: localeMenu.value,
  contentProps: localeContentProps.value,
  overlay: localeOverlay,
  setOpen: setLocaleOpen,
  select: selectLocale
}]);

/**
 * Avoid replacing the menu on unrelated editor context updates.
 * @param id - Stable setting identity.
 * @param value - Current selection.
 * @param label - Optional translated name supplied by the host.
 * @returns A projection stable across selection and document updates.
 */
function useSwitchMenu(id: "theme" | "backend" | "locale", value: () => string, label?: () => string) {
  return computed<ReturnType<typeof classicSwitch>>((previous) => {
    const current = value();
    const name = label?.();
    if (previous?.current === current && previous.locale === props.locale && previous.override === name) return previous;
    return classicSwitch(id, current, props.locale, name);
  });
}

/** @param value - Chosen appearance mode. */
function selectTheme(value: string | undefined): void {
  themeOverlay.close();
  appearance.select(value);
}

/**
 * Selects a render backend through the public update lifecycle.
 * @param value - Public menu value, validated at the product boundary.
 */
function selectBackend(value: string | undefined): void {
  if (value !== "canvas" && value !== "svg") return;
  backendOverlay.close();
  if (value !== (props.model.context?.backend ?? props.model.backend)) props.model.switchBackend?.(value);
}

/**
 * Selects interface language without changing document content.
 * @param value - Public menu value, validated at the product boundary.
 */
function selectLocale(value: string | undefined): void {
  if (value !== "zh-CN" && value !== "en") return;
  localeOverlay.close();
  if (value !== props.locale) props.model.context?.instance.update({ locale: value });
}
</script>

<template>
  <div class="qk-classic-editor__product-switches">
    <!-- Tooltip wraps the Menu so both triggers merge onto one icon button; the Tooltip adopts the Menu's trigger id so the menu keeps its anchor. -->
    <QuireTooltipRoot
      v-for="control in switches"
      :key="control.id"
      :trigger-id="`menu:qk-classic-switch-${control.id}:trigger`"
      :disabled="control.overlay.isVisible()"
      :open-delay="420"
      placement="bottom"
    >
      <QuireMenu
        :id="`qk-classic-switch-${control.id}`"
        v-bind="control.contentProps"
        :items="control.menu.items"
        :aria-label="control.menu.label"
        :data-classic-switch="control.id"
        :open="control.overlay.isVisible()"
        placement="bottom-end"
        min-width="128px"
        @update:open="control.setOpen"
        @select="control.select"
      >
        <template #trigger>
          <QuireTooltipTrigger as-child>
            <QuireIconButton
              v-bind="control.overlay.ownerAttributes"
              :class="`qk-classic-editor__${control.id}-select`"
              :label="control.menu.title"
              variant="ghost"
              size="sm"
            ><QuireIcon :name="control.icon" :size="16" /></QuireIconButton>
          </QuireTooltipTrigger>
        </template>
      </QuireMenu>
      <QuireTooltipContent :content="control.menu.title" />
    </QuireTooltipRoot>
  </div>
</template>
