<template>
  <section class="helio" :class="{ 'helio--dark': dark }" :aria-label="title">
    <header class="helio-header">
      <h1>{{ title }}</h1>
      <p>{{ resourcesVisible ? resourceSubtitle : taskSubtitle }}</p>
    </header>
    <div class="helio-card">
      <div
        class="helio-toolbar"
        role="toolbar"
        :aria-label="resourcesVisible ? 'Resource tools' : 'Gantt tools'"
      >
        <SegmentedSwitch
          :value="view"
          :options="[...viewOptions]"
          aria-label="View"
          role="tablist"
          :on-change="changeView"
        />
        <SegmentedSwitch
          v-if="!resourcesVisible"
          :value="zoom"
          :options="[...zoomOptions]"
          aria-label="Timeline scale"
          role="radiogroup"
          :on-change="changeZoom"
        />
        <span v-else class="helio-range">{{ resourceRange }}</span>
        <button v-rv-control type="button" @click="today">Today</button>
        <div v-if="!resourcesVisible" class="helio-tools">
          <button
            v-rv-control
            type="button"
            class="rv-btn-ghost"
            @click="openConflict"
          >
            <i class="helio-swatch helio-swatch--conflict" />1 capacity conflict
          </button>
          <button
            v-rv-control
            type="button"
            :aria-pressed="baseline"
            @click="toggleBaseline"
          >
            <i class="helio-swatch helio-swatch--baseline" />Baseline
          </button>
          <button
            v-rv-control
            type="button"
            :aria-pressed="criticalPath"
            @click="toggleCriticalPath"
          >
            <i class="helio-swatch helio-swatch--critical" />Critical path
          </button>
        </div>
        <Legend
          v-else
          label="Resource capacity"
          :items="resourceLegend"
          class-name="helio-tools"
        />
      </div>
      <div
        v-show="!resourcesVisible"
        class="helio-task-panel"
        aria-label="Gantt chart"
      >
        <RevoGrid
          ref="grid"
          :class="gridClass"
          :data-scale="zoom"
          :theme="dark ? 'darkCompact' : 'compact'"
          hide-attribution
          range
          resize
          row-class="deliveryRowClass"
          :plugins="plugins"
          :columns="columns"
          :source="source"
          :gantt.prop="gantt"
          :row-size="scheduleRowSize(true)"
          :gantt-dependencies.prop="dependencies"
          :gantt-calendars.prop="calendars"
          :gantt-resources.prop="resources"
          :gantt-assignments.prop="assignments"
          :gantt-baselines.prop="baselines"
        />
        <footer class="helio-footer">
          <Legend label="Schedule legend" :items="taskLegend" />
          <span
            >{{ source.length }} tasks · {{ dependencies.length }} dependencies
            · working calendar Mon–Fri</span
          >
        </footer>
      </div>
      <DeliveryCapacity
        :dark="dark"
        v-if="resourcesVisible"
        :capacity="capacity"
        :selected="selected"
        @select="selected = $event"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import { Legend, SegmentedSwitch } from '@revolist/ui/vue';
import { vRvControl } from '@revolist/ui/vue-control';
import '@revolist/ui/styles.css';
import './professional-services.presentation.scss';
import { currentTheme, observeCurrentTheme } from '../../theme';
import DeliveryCapacity from './professional-services.capacity.vue';
import {
  createCapacity,
  firstSelection,
  readCapacity,
  resourceLegend,
  resourceRange,
  resourceSubtitle,
  type ResourceSelection,
} from './professional-services.capacity';
import {
  PROFESSIONAL_SERVICES_TASKS as tasks,
  PROFESSIONAL_SERVICES_BASELINES as baselines,
  PROFESSIONAL_SERVICES_DEPENDENCIES as dependencies,
  PROFESSIONAL_SERVICES_RESOURCES as resources,
  PROFESSIONAL_SERVICES_ASSIGNMENTS as assignments,
  PROFESSIONAL_SERVICES_CALENDARS as calendars,
  REPORT_DATE,
} from './professional-services.data';
import {
  applyScheduleOverlays,
  columns,
  gridClass,
  plugins,
  scheduleConfig,
  scheduleRowSize,
  showReportDate,
  taskLegend,
  taskSubtitle,
  title,
  viewOptions,
  zoomOptions,
  zoomSchedule,
  type DeliveryView,
  type DeliveryZoom,
} from './professional-services.schedule';

const grid = ref<{ $el: HTMLRevoGridElement }>();
const source = tasks.map((task) => ({ ...task }));
const dark = ref(currentTheme().isDark());
const view = ref<DeliveryView>('tasks');
const zoom = ref<DeliveryZoom>('week');
const baseline = ref(true);
const criticalPath = ref(true);
const resourcesVisible = computed(() => view.value === 'resources');
const gantt = scheduleConfig(true, true);
const capacity = shallowRef(createCapacity());
const selected = ref<ResourceSelection>(firstSelection);
const disconnect = observeCurrentTheme((value) => {
  dark.value = value;
});
onBeforeUnmount(disconnect);

async function changeView(next: string | number) {
  view.value = next as DeliveryView;
  if (next === 'resources')
    capacity.value = await readCapacity(grid.value?.$el);
}

function changeZoom(next: string | number) {
  zoom.value = next as DeliveryZoom;
  void zoomSchedule(grid.value?.$el, zoom.value);
}

function today() {
  if (resourcesVisible.value)
    selected.value = { ...selected.value, date: REPORT_DATE };
  else void showReportDate(grid.value?.$el);
}

function toggleBaseline() {
  baseline.value = !baseline.value;
  applyScheduleOverlays(grid.value?.$el, baseline.value, criticalPath.value);
}

function toggleCriticalPath() {
  criticalPath.value = !criticalPath.value;
  applyScheduleOverlays(grid.value?.$el, baseline.value, criticalPath.value);
}

function openConflict() {
  selected.value = firstSelection;
  void changeView('resources');
}
</script>
