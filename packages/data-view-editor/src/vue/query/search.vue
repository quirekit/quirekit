<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { QuireIcon, QuireInput } from "@quirekit/ui/vue";
const t = useDataViewMessages();
const search = defineModel<string>({required: true});
</script>
<template>
  <div class="dv-search"><QuireInput v-model="search" type="search" :aria-label="t.search" :placeholder="t.search + '…'" :maxlength="256" clearable size="sm" width="100%"><template #leading><QuireIcon name="search" /></template></QuireInput></div>
</template>
