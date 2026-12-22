import { defineCustomElements } from '@revolist/revogrid/loader';
import { createControl } from '@revolist/ui';
import { createFrameworkMount } from '@revolist/ui/framework';
import { createLegendElement } from '@revolist/ui/native';
import {
  Button,
  ButtonGroup,
  Dropdown,
  SegmentedSwitch,
} from '@revolist/ui/preact';
import { h } from 'preact';
import '@revolist/ui/styles.css';
import './resource-planning.presentation.scss';
import { observeCurrentTheme } from '../../theme';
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

defineCustomElements();

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function button(label: string, action: () => void, className = '') {
  const element = createControl(document, 'button', {
    type: 'button',
    class: className,
  });
  element.textContent = label;
  element.onclick = action;
  return element;
}

function taskGrid() {
  const grid = document.createElement('revo-grid');
  grid.hideAttribution = true;
  grid.range = true;
  grid.resize = true;
  grid.rowSize = 40;
  grid.columns = taskColumns;
  grid.plugins = taskPlugins;
  grid.gantt = scheduleConfig(false, true, false);
  grid.ganttDependencies = dependencies;
  grid.ganttCalendars = calendars;
  grid.ganttResources = resources;
  grid.ganttAssignments = assignments;
  grid.ganttBaselines = baselines;
  return grid;
}

export function load(parentSelector: string): (() => void) | undefined {
  const parent = document.querySelector(parentSelector);
  if (!parent) return;

  let view: PlanningView = 'resources';
  let scale: CapacityScale = 'day';
  let date = initialDate;
  let role = '';
  let leveled = false;
  let baseline = false;
  let critical = true;
  let project = createInitialProject();
  let data = projectCapacity(project, leveled);

  const shell = node('section', 'pace');
  shell.setAttribute('aria-label', labels.title);
  const title = node('h1', '', labels.title);
  const viewHost = node('div');
  const scaleHost = node('div');
  const viewSwitch = createFrameworkMount(viewHost, () => {}, {
    styles: false,
  });
  const scaleSwitch = createFrameworkMount(scaleHost, () => {}, {
    styles: false,
  });

  const periodControl = node('div');
  const periodGroup = createFrameworkMount(periodControl, () => {}, {
    styles: false,
  });

  const roleHost = node('div', 'pace-role-slot');
  const rolePicker = createFrameworkMount(roleHost, () => {}, {
    styles: false,
  });
  const level = button(labels.autoLevel, () => {
    leveled = !leveled;
    applySchedule();
    updateCapacity();
  });
  const actions = node('div', 'pace-actions');
  actions.append(periodControl, scaleHost, roleHost, level);
  const taskActions = node('div', 'pace-actions');

  const baselineButton = button(labels.baseline, () => {
    baseline = !baseline;
    applySchedule();
  });
  const criticalButton = button(labels.criticalPath, () => {
    critical = !critical;
    applySchedule();
  });
  taskActions.append(baselineButton, criticalButton);
  const header = node('header', 'pace-header');
  header.append(title, node('p', '', labels.subtitle));
  const workspace = node('div', 'pace-workspace');
  const toolbar = node('div', 'pace-toolbar');
  toolbar.append(viewHost, actions, taskActions);
  const status = node('div', 'pace-status');
  status.setAttribute('role', 'status');

  const grid = taskGrid();
  const taskPanel = node('div', 'pace-task-panel');
  taskPanel.append(grid);

  const heatmap = document.createElement('revo-grid');
  heatmap.className = 'pace-capacity cell-border';
  heatmap.hideAttribution = true;
  heatmap.readonly = true;
  heatmap.rowSize = 44;
  heatmap.stretch = 'all';
  heatmap.plugins = capacityPlugins;
  const footer = node('footer', 'pace-footer');
  footer.append(
    createLegendElement(document, {
      label: labels.legend,
      items: capacityLegend,
    }),
    node('span', '', labels.hint),
  );
  const resourcePanel = node('div', 'pace-resource-panel');
  resourcePanel.setAttribute('role', 'region');
  resourcePanel.setAttribute('aria-label', labels.heatmap);
  resourcePanel.append(heatmap, footer);
  workspace.append(toolbar, resourcePanel, taskPanel, status);
  shell.append(header, workspace);
  parent.append(shell);
  grid.source = tasks.map((task) => ({ ...task }));
  updateRoles();
  applySchedule();
  updateView();
  updatePeriod();
  void refreshProject();

  const disconnect = observeCurrentTheme((dark) => {
    grid.theme = heatmap.theme = dark ? 'darkCompact' : 'compact';
    shell.classList.toggle('pace--dark', dark);
  });

  function applySchedule() {
    grid.gantt = scheduleConfig(baseline, critical, leveled);
    baselineButton.setAttribute('aria-pressed', String(baseline));
    criticalButton.setAttribute('aria-pressed', String(critical));
  }

  function updateRoles() {
    const roles = roleOptions(project.resources.map(({ role }) => role));
    if (role && !roles.some(({ value }) => value === role)) role = '';
    rolePicker.render(Dropdown, {
      className: 'rv-select',
      value: role || allRoles,
      source: roles,
      config: rolePickerConfig,
      onChange: (value: unknown) => {
        role = selectedRole(value);
        updateRoles();
        updatePeriod();
      },
    });
  }

  function updateCapacity() {
    data = projectCapacity(project, leveled);
    updatePeriod();
  }

  function updatePeriod() {
    const period = capacityPeriod(data, date, scale, role);
    periodGroup.render(ButtonGroup, {
      className: 'pace-period',
      label: labels.period,
      children: [
        h(
          Button,
          {
            variant: 'ghost',
            'aria-label': labels.previous,
            onClick: () => page(-1),
          },
          '‹',
        ),
        h(
          'span',
          { class: 'pace-period-label', 'aria-live': 'polite' },
          period.label,
        ),
        h(
          Button,
          {
            variant: 'ghost',
            'aria-label': labels.next,
            onClick: () => page(1),
          },
          '›',
        ),
      ],
    });
    heatmap.style.height = `${capacityGridHeight(period.rows.length, scale)}px`;
    heatmap.colSize = capacityGridColumnSize(scale);
    heatmap.columns = capacityColumns(period, scale);
    heatmap.source = period.rows;
    heatmap.pinnedBottomSource = [period.team];
    level.textContent = leveled ? labels.undoLevel : labels.autoLevel;
    status.textContent = leveled
      ? levelingResult(data.moved, data.conflicts)
      : '';
  }

  function page(direction: -1 | 1) {
    date = shiftPeriod(date, scale, direction);
    updatePeriod();
  }

  async function refreshProject() {
    const snapshot = await readProject(grid);
    if (!shell.isConnected || !snapshot?.tasks.length) return;
    project = snapshot;
    updateRoles();
    updateCapacity();
  }

  function updateView() {
    const showResources = view === 'resources';
    taskPanel.hidden = taskActions.hidden = showResources;
    resourcePanel.hidden = actions.hidden = !showResources;
    viewSwitch.render(SegmentedSwitch, {
      value: view,
      options: viewOptions,
      ariaLabel: labels.view,
      role: 'tablist',
      onChange: (value: string | number) => {
        view = value as PlanningView;
        updateView();
        if (view === 'resources') void refreshProject();
      },
    });
    scaleSwitch.render(SegmentedSwitch, {
      value: scale,
      options: scaleOptions,
      ariaLabel: labels.scale,
      role: 'radiogroup',
      onChange: (value: string | number) => {
        scale = value as CapacityScale;
        updateView();
        updatePeriod();
      },
    });
  }

  return () => {
    disconnect();
    viewSwitch.destroy();
    scaleSwitch.destroy();
    rolePicker.destroy();
    periodGroup.destroy();
    shell.remove();
  };
}
