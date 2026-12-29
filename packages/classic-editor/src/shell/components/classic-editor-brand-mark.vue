<script setup lang="ts">
import { classicBrand } from "../brand";
</script>

<template>
  <span class="qk-classic-editor__brand-mark" aria-hidden="true">
    <svg
      :viewBox="classicBrand.viewBox"
      data-mark-variant="micro-upright-shell-airy-content"
      focusable="false"
    >
      <g
        class="qk-classic-editor__brand-content"
        fill="none"
        stroke="currentColor"
        stroke-width=".65"
        stroke-linecap="round"
      >
        <path :d="classicBrand.text" />
      </g>
      <path
        class="qk-classic-editor__brand-outline"
        :d="classicBrand.outline"
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
      />
      <path
        class="qk-classic-editor__brand-nib"
        :d="classicBrand.nib"
        fill="currentColor"
      />
    </svg>
  </span>
</template>
