<script setup lang="ts">
import { NavigationMenu } from '@ark-ui/vue/navigation-menu';
import { positionNavigationContent } from '../../components/navigation-menu/position';
import { useTemplateRef, watchEffect } from 'vue';
import { containPointerLeave } from '../../components/navigation-menu/interaction';

const props = withDefaults(defineProps<{ open: boolean; trigger: 'click' | 'hover'; side?: boolean; grid?: boolean; rich?: boolean }>(), { side: false, grid: false, rich: false });
const panel = useTemplateRef<HTMLDivElement>('panel');

// Ark owns navigation and dismissal. Floating UI only projects the existing
// trigger/content pair into viewport coordinates, including RTL and edge flips; only grid panels align with the whole bar.
watchEffect(onCleanup => {
  const content = panel.value;
  if (!props.open || !content) return;
  const stop = positionNavigationContent(content, props);
  if (stop) onCleanup(stop);
}, { flush: 'post' });
</script>

<template>
  <NavigationMenu.Content as-child @pointerleave.capture="containPointerLeave($event, trigger)">
    <div ref="panel" :class="['qk-navigation-menu__panel', 'qk-navigation-menu__positioned', side && 'qk-navigation-menu__flyout', grid ? 'qk-navigation-menu__panel--grid' : rich && 'qk-navigation-menu__panel--rich']"><slot /></div>
  </NavigationMenu.Content>
</template>
