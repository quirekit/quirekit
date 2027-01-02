<script setup lang="ts">
import { Tour, useTour } from '@ark-ui/vue/tour';
import { computed, onMounted, ref, useId, watch } from 'vue';
import { readTourPlacement, tourSpotlightGap, watchTourStep, type QuireKitTourFinish, type QuireKitTourLayout, type readTourPosition } from '../../components/tour';
import { QuireButton } from '../button';
import { useQuireKitMessages } from '../locale-provider/context';
import { useQuireOverlayHost } from '../overlay-provider';
import QuireThemePortal from '../theme-provider/portal.vue';

/** One step owns one Ark tour, so its focus trap and page effects end with it. */
const props = defineProps<{
  /** Step with its place in the tour. */
  readonly position: NonNullable<ReturnType<typeof readTourPosition>>;
}>();
const emit = defineEmits<{
  /** The step is done. */
  advance: [];
  /** Show the previous explanation. */
  back: [];
  /** The uncovered element left the page. */
  lost: [];
  /** End the tour. */
  finish: [reason: QuireKitTourFinish];
}>();
const text = useQuireKitMessages('tour');
const { target: host } = useQuireOverlayHost();
const { step } = props.position;
const layout = ref<QuireKitTourLayout>({ radius: tourSpotlightGap, inside: false });
const id = `qk-tour-${useId()}`;
const api = useTour(computed(() => ({
  id,
  steps: [{ id: step.id, title: step.title, description: step.description ?? '', target: step.target, get placement() { return readTourPlacement(step); } }],
  closeOnInteractOutside: false,
  keyboardNavigation: false,
  spotlightOffset: { x: tourSpotlightGap, y: tourSpotlightGap },
  spotlightRadius: layout.value.radius,
  onStatusChange: ({ status }: { readonly status: string }) => {
    if (status === 'dismissed') emit('finish', 'skipped');
    else if (status === 'not-found') emit('finish', 'missing');
  }
})));
watch(() => api.value.open, (open, _previous, cleanup) => {
  if (!open) return;
  cleanup(watchTourStep(step, { layout: next => { layout.value = next; }, advance: () => emit('advance'), lost: () => emit('lost') }));
});
onMounted(() => api.value.start());

/** Uses the requested control for the reader, or moves on when the step only explains. */
function next(): void {
  const control = step.action?.();
  if (control) control.click(); else emit('advance');
}
</script>

<template>
  <Teleport :to="host">
    <QuireThemePortal>
      <Tour.Root :tour="api">
        <!-- A viewport-sized frame gives the cut-out and the explanation one coordinate origin wherever the portal mounts. -->
        <div class="qk-tour">
          <Tour.Backdrop class="qk-tour__backdrop" />
          <Tour.Spotlight class="qk-tour__spotlight" />
          <Tour.Positioner class="qk-tour__positioner" :data-inside="layout.inside || undefined">
            <Tour.Content class="qk-tour__content">
              <Tour.Arrow class="qk-tour__arrow"><Tour.ArrowTip class="qk-tour__arrow-tip" /></Tour.Arrow>
              <Tour.Title class="qk-tour__title">{{ step.title }}</Tour.Title>
              <Tour.Description v-if="step.description" class="qk-tour__description">{{ step.description }}</Tour.Description>
              <div class="qk-tour__footer">
                <span v-if="position.total > 1" class="qk-tour__progress">{{ text.progress(position.index + 1, position.total) }}</span>
                <QuireButton v-if="position.next" size="sm" variant="ghost" @click="emit('finish', 'skipped')">{{ text.skip }}</QuireButton>
                <QuireButton v-if="position.back" size="sm" variant="soft" @click="emit('back')">{{ text.previous }}</QuireButton>
                <QuireButton size="sm" color="primary" variant="solid" @click="next">{{ position.next ? text.next : text.done }}</QuireButton>
              </div>
            </Tour.Content>
          </Tour.Positioner>
        </div>
      </Tour.Root>
    </QuireThemePortal>
  </Teleport>
</template>
