<template>
  <section
    class="pace"
    :class="{ 'pace--dark': dark }"
    :aria-label="labels.title"
  >
    <header class="pace-header">
      <h1>{{ labels.title }}</h1>
      <p>{{ labels.subtitle }}</p>
    </header>
    <div class="pace-workspace">
      <div class="pace-toolbar">
        <SegmentedSwitch
          :value="view"
          :options="viewOptions"
          :aria-label="labels.view"
          role="tablist"
          :on-change="changeView"
        />
        <div v-if="view === 'resources'" class="pace-actions">
          <ButtonGroup class-name="pace-period" :label="labels.period">
            <button
              v-rv-control
              type="button"
              class="rv-btn-ghost"
              :aria-label="labels.previous"
              @click="page(-1)"
            >
              ‹
            </button>
            <span class="pace-period-label" aria-live="polite">{{
              period.label
            }}</span>
            <button
              v-rv-control
              type="button"
              class="rv-btn-ghost"
              :aria-label="labels.next"
              @click="page(1)"
            >
              ›
            </button>
          </ButtonGroup>
          <SegmentedSwitch
            :value="scale"
            :options="scaleOptions"
            :aria-label="labels.scale"
            role="radiogroup"
            :on-change="changeScale"
          />
          <div class="pace-role-slot">
            <Dropdown
              class-name="rv-select"
              :value="role || allRoles"
              :source="roles"
              :config="rolePickerConfig"
              :on-change="(value) => (role = selectedRole(value))"
            />
          </div>
          <button v-rv-control type="button" @click="leveled = !leveled">
            {{ leveled ? labels.undoLevel : labels.autoLevel }}
          </button>
        </div>
        <div v-else class="pace-actions">
          <button
            v-rv-control
            type="button"
            :aria-pressed="baseline"
            @click="baseline = !baseline"
          >
            {{ labels.baseline }}
          </button>
          <button
            v-rv-control
            type="button"
            :aria-pressed="critical"
            @click="critical = !critical"
          >
            {{ labels.criticalPath }}
          </button>
        </div>
      </div>
      <div
        v-if="view === 'resources'"
        class="pace-resource-panel"
        role="region"
        :aria-label="labels.heatmap"
      >
        <RevoGrid
          class="pace-capacity cell-border"
          :theme="theme"
          :columns="columns"
          :plugins="capacityPlugins"
          :source="period.rows"
          :pinned-bottom-source="team"
          :style="{ height: height + 'px' }"
          :row-size="44"
          :col-size="capacityGridColumnSize(scale)"
          :hide-attribution="true"
          :readonly="true"
          stretch="all"
        />
        <footer class="pace-footer">
          <Legend :label="labels.legend" :items="capacityLegend" />
          <span>{{ labels.hint }}</span>
        </footer>
      </div>
      <div v-show="view === 'tasks'" class="pace-task-panel">
        <RevoGrid
          ref="grid"
          :theme="theme"
          :columns="taskColumns"
          :source="source"
          :plugins="taskPlugins"
          :gantt.prop="gantt"
          :gantt-dependencies.prop="dependencies"
          :gantt-calendars.prop="calendars"
          :gantt-resources.prop="resources"
          :gantt-assignments.prop="assignments"
          :gantt-baselines.prop="baselines"
          :hide-attribution="true"
          :row-size="40"
          range
          resize
        />
      </div>
      <div class="pace-status" role="status">
        {{ leveled ? levelingResult(data.moved, data.conflicts) : '' }}
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import {
  ButtonGroup,
  Dropdown,
  Legend,
  SegmentedSwitch,
} from '@revolist/ui/vue';
import { vRvControl } from '@revolist/ui/vue-control';
import '@revolist/ui/styles.css';
import './resource-planning.presentation.scss';
import { currentTheme, observeCurrentTheme } from '../../theme';
import {
  capacityPeriod,
  createInitialProject,
  initialDate,
  projectCapacity,
  shiftPeriod,
  type CapacityScale,
  type PlanningView,
} from './resource-planning.capacity';
import {
  allRoles,
  assignments,
  baselines,
  calendars,
  capacityColumns,
  capacityGridHeight,
  capacityGridColumnSize,
  capacityLegend,
  capacityPlugins,
  dependencies,
  labels,
  levelingResult,
  readProject,
  roleOptions,
  rolePickerConfig,
  selectedRole,
  resources,
  scaleOptions,
  scheduleConfig,
  taskColumns,
  taskPlugins,
  tasks,
  viewOptions,
} from './resource-planning.workspace';

const view = ref<PlanningView>('resources');
const scale = ref<CapacityScale>('day');
const date = ref(initialDate);
const role = ref('');
const leveled = ref(false);
const baseline = ref(false);
const critical = ref(true);
const dark = ref(currentTheme().isDark());
const theme = computed(() => (dark.value ? 'darkCompact' : 'compact'));
const grid = ref<InstanceType<typeof RevoGrid>>();
const source = tasks.map((task) => ({ ...task }));
const project = shallowRef(createInitialProject());
const data = computed(() => projectCapacity(project.value, leveled.value));
const roles = computed(() =>
  roleOptions(project.value.resources.map(({ role }) => role)),
);
const period = computed(() =>
  capacityPeriod(data.value, date.value, scale.value, role.value),
);
const columns = computed(() => capacityColumns(period.value, scale.value));
const height = computed(() =>
  capacityGridHeight(period.value.rows.length, scale.value),
);
const team = computed(() => [period.value.team]);
const gantt = computed(() =>
  scheduleConfig(baseline.value, critical.value, leveled.value),
);

const disconnect = observeCurrentTheme((value) => {
  dark.value = value;
});
onBeforeUnmount(disconnect);
onMounted(refreshProject);

async function refreshProject() {
  const snapshot = await readProject(grid.value?.$el);
  if (snapshot?.tasks.length) project.value = snapshot;
}

function changeView(value: string | number) {
  view.value = value as PlanningView;
  if (view.value === 'resources') void refreshProject();
}

function changeScale(value: string | number) {
  scale.value = value as CapacityScale;
}

function page(direction: -1 | 1) {
  date.value = shiftPeriod(date.value, scale.value, direction);
}
</script>
