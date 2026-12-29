<script setup lang="ts">
import { controlEntryKey } from "../../../components/control/entry-key";
import { computed, type HTMLAttributes } from "vue";
import { projectQuireKitMenu, type QuireKitMenuEntry } from "../../../components/menu";
import { menuDescription as description, fileSubmenuSize as submenuSize, menuHasIcons } from "../../../components/menu/projection";
import QuireMenuItem from "../menu-item.vue";
import QuireMenuGroup from "../menu-group.vue";
import QuireMenuSubmenu from "../menu-submenu.vue";
import QuireFileIcon from "../../file-icon/file-icon.vue";
import QuireIcon from "../../icon/icon.vue";
import QuireMenuSeparator from "../menu-separator.vue";
import QuireMenuRadioGroup from "../menu-radio-group.vue";
import QuireMenuRadioItem from "../menu-radio-item.vue";
import QuireMenuCheckboxItem from "../menu-checkbox-item.vue";

/** Framework-neutral declarations rendered inside a public Menu root. */
interface Props {
  /** Live localized item tree. */
  readonly items: readonly QuireKitMenuEntry[];
  /** A nested level shares the root's filtered directory. */
  readonly projected?: boolean;
  /** Owner attributes projected to every teleported child menu. */
  readonly contentProps?: HTMLAttributes | undefined;
  /** Default close policy for ordinary commands. */
  readonly closeOnSelect?: boolean;
  /** Rows of an enclosing group's level have icons, so text here starts where theirs does. */
  readonly aligned?: boolean;
}
defineOptions({ name: "QuireMenuItems" });
const props = defineProps<Props>();
const rows = computed(() => props.projected ? props.items : projectQuireKitMenu(props.items));
const inset = computed(() => props.aligned || menuHasIcons(rows.value));

defineSlots<{
  /** Optional product-owned leading illustration, recursively forwarded to leaves. */
  leading?: (props: { item: QuireKitMenuEntry }) => unknown;
}>();
const emit = defineEmits<{ /** Enabled leaf activation, once per request. */ select: [value: string] }>();
</script>

<template>
  <template v-for="(item, index) in rows" :key="controlEntryKey(item, index)">
    <QuireMenuSeparator v-if="item.kind === 'separator'" />
    <QuireMenuGroup v-else-if="item.kind === 'group'" :label="item.label">
      <QuireMenuItems projected :aligned="inset" :items="item.children ?? []" :content-props="contentProps ?? {}" v-bind="closeOnSelect === undefined ? {} : { closeOnSelect }" @select="emit('select', $event)">
        <template v-if="$slots.leading" #leading="scope"><slot name="leading" v-bind="scope" /></template>
      </QuireMenuItems>
    </QuireMenuGroup>
    <QuireMenuSubmenu v-else-if="item.kind === 'submenu' && !item.disabled" v-bind="submenuSize(item)" :content-props="contentProps ?? {}" :inset="inset" :tone="item.tone ?? 'neutral'">
      <template #trigger>{{ item.label }}</template>
      <template v-if="item.icon || item.iconData" #leading><QuireIcon :name="item.icon" :data="item.iconData" /></template>
      <QuireMenuItems projected :items="item.children ?? []" :content-props="contentProps ?? {}" v-bind="closeOnSelect === undefined ? {} : { closeOnSelect }" @select="emit('select', $event)">
        <template v-if="$slots.leading" #leading="scope"><slot name="leading" v-bind="scope" /></template>
      </QuireMenuItems>
    </QuireMenuSubmenu>
    <!-- A disabled submenu keeps its disclosure mark so it still reads as a submenu, not as a dead label. -->
    <QuireMenuItem v-else-if="item.kind === 'submenu'" :inset="inset" :value="item.value" disabled :tone="item.tone ?? 'neutral'"
      :aria-label="item.label" :description="description(item)" :wrap="!!description(item)"
      :aria-description="description(item) || undefined" :title="item.reason">
      <template v-if="$slots.leading || item.icon || item.iconData" #leading><slot name="leading" :item="item"><QuireIcon v-if="item.icon || item.iconData" :name="item.icon" :data="item.iconData" /></slot></template>
      {{ item.label }}
      <template #trailing><span class="qk-menu__disclosure"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3.5 4.5 4.5L6 12.5" /></svg></span></template>
    </QuireMenuItem>
    <QuireMenuRadioGroup v-else-if="item.kind === 'radio-group'" :label="item.label" :model-value="item.selectedValue ?? ''" @update:model-value="emit('select', $event)">
      <QuireMenuRadioItem v-for="option in item.children ?? []" :key="option.value" :value="option.value" :disabled="item.disabled || option.disabled || false" :shortcut="option.shortcut ?? ''" :close-on-select="option.closeOnSelect ?? false"
        :inset="inset" :title="option.reason ?? item.reason"
        :aria-description="[option.suffix, item.disabled || option.disabled ? option.reason ?? item.reason : undefined].filter(Boolean).join(' · ') || undefined">
        <template v-if="$slots.leading || option.icon || option.iconData" #leading><slot name="leading" :item="option"><QuireIcon v-if="option.icon || option.iconData" :name="option.icon" :data="option.iconData" /></slot></template>
        {{ option.label }}
        <template v-if="option.suffix && !option.shortcut?.length" #trailing>{{ option.suffix }}</template>
      </QuireMenuRadioItem>
    </QuireMenuRadioGroup>
    <QuireMenuCheckboxItem v-else-if="item.checked !== undefined" :value="item.value" :checked="item.checked"
      :disabled="item.disabled ?? false" :shortcut="item.shortcut ?? ''" :tone="item.tone ?? 'neutral'" :close-on-select="item.closeOnSelect ?? false" :title="item.reason" :aria-description="item.disabled ? item.reason : undefined" :inset="inset" @update:checked="emit('select', item.value)">
      <template v-if="$slots.leading || item.icon || item.iconData" #leading><slot name="leading" :item="item"><QuireIcon v-if="item.icon || item.iconData" :name="item.icon" :data="item.iconData" /></slot></template>
      {{ item.label }}
    </QuireMenuCheckboxItem>
    <QuireMenuItem v-else :aria-label="description(item) || item.fileKind ? item.label : undefined"
      :aria-description="[description(item), item.fileKind ? item.suffix : undefined].filter(Boolean).join(' · ') || undefined"
      :description="description(item)" :wrap="!!(description(item) || item.fileKind || item.suffix)"
      :inset="inset" :value="item.value" :disabled="item.disabled ?? false" :shortcut="item.shortcut ?? ''" :tone="item.tone ?? 'neutral'"
      :close-on-select="item.closeOnSelect ?? closeOnSelect ?? true" :title="item.reason" @select="emit('select', item.value)">
      <template v-if="$slots.leading || item.icon || item.iconData || item.fileKind" #leading>
        <slot name="leading" :item="item">
          <QuireFileIcon v-if="item.fileKind" :kind="item.fileKind" :size="16"
            :class="{ 'opacity-50': item.disabled }" />
          <QuireIcon v-else-if="item.icon || item.iconData" :name="item.icon" :data="item.iconData" />
        </slot>
      </template>
      {{ item.label }}
      <template v-if="item.disclosure" #trailing><span class="qk-menu__disclosure"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3.5 4.5 4.5L6 12.5" /></svg></span></template>
      <template v-else-if="item.suffix && !item.shortcut?.length" #trailing>{{ item.suffix }}</template>
    </QuireMenuItem>
  </template>
</template>
