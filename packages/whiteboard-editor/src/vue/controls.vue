<script setup lang="ts">
import {
  QuireDrawerRoot, QuireDrawerContent,
  QuireDialogRoot,
  QuireDialogContent,
  QuireButton, QuirePopconfirm,
  QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent,
  QuireTextarea,
  QuireCommandPalette,
  QuireImageCropper,
  QuireInput,
  QuireEmptyState,
  QuireSegmented,
  QuireIcon,
  QuireIconButton
} from "@quirekit/ui/vue";
import BoardToolbar from "./toolbar.vue";
import type { WhiteboardControl } from "../board/types";

defineProps<{ controls: WhiteboardControl[] }>();
</script>

<template>
  <Teleport v-for="control in controls" :key="control.key ?? control.label" :to="control.target">
    <BoardToolbar v-if="control.kind === 'toolbar'" :toolbar="control" />
    <QuireTooltipRoot v-else-if="control.kind === 'pageHint'" :trigger-id="control.triggerId" default-open placement="top">
      <QuireTooltipContent :content="control.label" />
    </QuireTooltipRoot>
    <QuireTooltipRoot v-else-if="control.kind === 'overview'" placement="top">
      <QuireTooltipTrigger as-child>
        <QuireButton variant="ghost" size="lg" :aria-label="control.label" aria-expanded="false"
          :aria-description="control.name + ' · ' + control.count" @click="control.execute($event.currentTarget as HTMLElement)">
          <span class="qk-board-page-caption"><QuireIcon name="layoutGrid" />
            <span class="qk-board-summary">{{ control.name }}</span><span class="qk-board-count">{{ control.count }}</span>
          </span>
        </QuireButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent :content="control.name" />
    </QuireTooltipRoot>
    <QuireTooltipRoot v-else-if="control.kind === 'button' || control.kind === 'tool'" :placement="control.kind === 'tool' ? 'right' : 'bottom'">
      <QuireTooltipTrigger as-child>
        <QuireIconButton v-if="control.kind === 'tool'" variant="ghost" size="lg" role="radio" :data-tool="control.tool"
          :aria-checked="control.active()" :label="control.label" @click="control.execute">
          <span v-if="control.artwork" class="qk-board-glyph" v-html="control.artwork" />
          <QuireIcon v-else :name="control.icon" />
        </QuireIconButton>
        <QuireIconButton v-else variant="ghost" :aria-haspopup="control.menu ? 'menu' : undefined"
          :label="control.label" :disabled="control.disabled" @click="control.execute">
          <QuireIcon :name="control.icon" />
        </QuireIconButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent v-if="control.kind === 'tool'" :content="control.hint" :shortcut="[control.shortcut]" />
      <QuireTooltipContent v-else :content="control.label" />
    </QuireTooltipRoot>
    <QuirePopconfirm v-else-if="control.kind === 'remove'" :title="control.title" danger :confirm-label="control.label" @confirm="control.execute">
      <QuireButton variant="ghost" color="danger"><template #leading><QuireIcon name="trash" /></template>{{ control.label }}</QuireButton>
    </QuirePopconfirm>
    <QuireTextarea v-else-if="control.kind === 'data'" :default-value="control.value" :aria-label="control.label" :rows="7" width="100%" />
    <QuireCommandPalette v-else-if="control.kind === 'commands'" :groups="control.groups" :label="control.label" @select="item=>control.run(item.key)" />
    <QuireImageCropper v-else-if="control.kind === 'crop'" :alt="control.label" :src="control.src" :model-value="control.value" :height="300"
      @change="result => control.change(result.crop)" />
    <QuireDrawerRoot v-else-if="control.kind === 'workshopFrame'" side="bottom" open :drag-enabled="false" :restore-focus="false"
      @update:open="!$event && control.close()">
      <QuireDrawerContent :title="control.label" size="large">
        <template #headerActions><div :ref="control.header" class="qk-workshop-share-slot" /></template>
        <div :ref="control.body" />
      </QuireDrawerContent>
    </QuireDrawerRoot>
    <QuireButton v-else-if="control.kind === 'ballot'" variant="ghost" color="neutral" size="lg"
      :aria-label="control.label" :aria-pressed="control.chosen" @click="control.execute">
      <template #leading><QuireIcon :name="control.icon" /></template>
      <span class="qk-vote-label">{{ control.text }}</span>
      <template #trailing><strong class="qk-vote-count">{{ control.count }}</strong></template>
    </QuireButton>
    <QuireInput v-else-if="control.kind === 'search'" type="search" :model-value="control.value" :aria-label="control.label"
      :placeholder="control.label" width="100%" @update:model-value="control.change" />
    <QuireInput
      v-else-if="control.kind === 'field'"
      :default-value="control.value"
      :aria-label="control.label"
      :placeholder="control.placeholder ?? ''"
      :list="control.list"
      :maxlength="control.limit"
      width="100%"
    />
    <QuireButton
      v-else-if="control.kind === 'action'" :disabled="!!control.disabled"
      :variant="control.primary ? 'solid' : 'ghost'"
      :color="control.primary ? 'primary' : 'neutral'"
      size="lg"
      :aria-label="control.label"
      @click="control.execute"
    >
      <template #leading><QuireIcon :name="control.icon" /></template><span class="qk-board-library-label">{{ control.label }}</span>
    </QuireButton>
    <QuireDialogRoot
      v-else-if="control.kind === 'reader'"
      :open="true"
      :restore-focus="false"
      @update:open="
        open => {
          if (!open) control.close();
        }
      "
    >
      <QuireDialogContent class="qk-whiteboard-overlay" size="max" :title="control.label"
        ><div class="qk-board-note-text">{{ control.text }}</div></QuireDialogContent
      >
    </QuireDialogRoot>
    <QuireEmptyState v-else-if="control.kind === 'illustration'" illustrated scene="documents" size="sm" :label="control.label" />
    <QuireSegmented
      v-else-if="control.kind === 'modes'"
      :label="control.label"
      :model-value="control.value"
      :items="control.items"
      size="sm"
      @update:model-value="value => control.commit(value ?? null)"
    />
  </Teleport>
</template>
