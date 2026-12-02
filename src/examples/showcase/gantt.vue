<script setup lang="ts">
import '@revolist/ui/styles.css';
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import { GanttToolbar } from '@revolist/gantt/vue';
import { currentTheme, observeCurrentTheme } from '../../theme';
import { configureMobileGanttPanel } from '../../mobile-gantt-panel';
import { createGanttShowcaseState } from './gantt-showcase-state';

const state = createGanttShowcaseState();
const isDark = ref(currentTheme().isDark());
const grid = shallowRef<HTMLRevoGridElement>();
let disconnectTheme: (() => void) | undefined;
let disconnectMobilePanel: (() => void) | undefined;

function connectGrid(event: Event) {
  const element = event.target as HTMLRevoGridElement;
  if (grid.value === element) return;
  disconnectMobilePanel?.();
  grid.value = element;
  disconnectMobilePanel = configureMobileGanttPanel(element);
}

onMounted(() => {
  disconnectTheme = observeCurrentTheme((dark) => {
    isDark.value = dark;
  });
});

onBeforeUnmount(() => {
  disconnectTheme?.();
  disconnectMobilePanel?.();
});
</script>

<template>
  <section
    class="gantt-showcase-shell grow h-full"
    :class="isDark ? 'gantt-showcase-shell--dark' : 'gantt-showcase-shell--light'"
  >
    <div class="gantt-showcase-controls">
      <GanttToolbar v-if="grid" :grid="grid" :options="state.toolbarOptions" />
    </div>
    <RevoGrid
      class="gantt-showcase-grid"
      :theme="isDark ? 'darkCompact' : 'compact'"
      :readonly="false"
      range
      resize
      :row-size="42"
      :row-headers="false"
      hide-attribution
      :auto-size-column="false"
      :plugins="state.plugins"
      :hide-columns.prop="state.hiddenColumns"
      :columns="state.columns"
      :gantt.prop="state.gantt"
      :gantt-dependencies.prop="state.dependencies"
      :gantt-calendars.prop="state.calendars"
      :gantt-resources.prop="state.resources"
      :gantt-assignments.prop="state.assignments"
      :gantt-baselines.prop="state.baselines"
      :source="state.source"
      @aftergridinit="connectGrid"
    />
  </section>
</template>

<style src="./gantt.scss" lang="scss"></style>
