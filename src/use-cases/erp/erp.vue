<template>
  <section ref="host">
    <div ref="panel" class="erp-cockpit-panel">
      <RevoGrid @aftergridinit="mountCockpit" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import { mountErpCockpit } from './erp-cockpit';

const host = useTemplateRef('host');
const panel = useTemplateRef('panel');
let destroy: (() => void) | undefined;
function mountCockpit() {
  if (!destroy && host.value && panel.value) {
    destroy = mountErpCockpit(host.value, panel.value);
  }
}
onBeforeUnmount(() => destroy?.());
</script>
