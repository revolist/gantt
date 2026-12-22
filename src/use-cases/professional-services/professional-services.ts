import { defineCustomElements } from '@revolist/revogrid/loader';
import { createLegendElement } from '@revolist/ui/native';
import { createControl } from '@revolist/ui';
import { SegmentedSwitch } from '@revolist/ui/preact';
import { createFrameworkMount } from '@revolist/ui/framework';
import '@revolist/ui/styles.css';
import './professional-services.presentation.scss';
import { currentTheme, observeCurrentTheme } from '../../theme';
import {
  createResourcePanel,
  node,
} from './professional-services.capacity.dom';
import {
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

defineCustomElements();

const swatch = (tone: string) =>
  node('i', `helio-swatch helio-swatch--${tone}`);

function action(label: string, handler: () => void, tone?: string) {
  const button = createControl(document, 'button', {
    type: 'button',
    class: tone === 'conflict' ? 'rv-btn-ghost' : undefined,
  });
  button.textContent = label;
  button.onclick = handler;
  if (tone) button.prepend(swatch(tone));
  return button;
}

function createSchedule() {
  const grid = document.createElement('revo-grid');
  grid.className = gridClass;
  grid.hideAttribution = true;
  grid.range = true;
  grid.resize = true;
  grid.rowSize = scheduleRowSize(true);
  grid.rowClass = 'deliveryRowClass';
  grid.plugins = plugins;
  grid.columns = columns;
  grid.gantt = scheduleConfig(true, true);
  grid.ganttDependencies = dependencies;
  grid.ganttCalendars = calendars;
  grid.ganttResources = resources;
  grid.ganttAssignments = assignments;
  grid.ganttBaselines = baselines;

  const panel = node('div', 'helio-task-panel');
  panel.setAttribute('aria-label', 'Gantt chart');
  const footer = node('footer', 'helio-footer');
  footer.append(
    createLegendElement(document, {
      label: 'Schedule legend',
      items: taskLegend,
    }),
    node(
      'span',
      '',
      `${tasks.length} tasks · ${dependencies.length} dependencies · working calendar Mon–Fri`,
    ),
  );
  panel.append(grid, footer);
  return { grid, panel };
}

export function load(parentSelector: string): (() => void) | undefined {
  const parent = document.querySelector(parentSelector);
  if (!parent) return;

  const shell = node('section', 'helio');
  shell.setAttribute('aria-label', title);
  const header = node('header', 'helio-header');
  const subtitle = node('p', '', taskSubtitle);
  header.append(node('h1', '', title), subtitle);

  const card = node('div', 'helio-card');
  const toolbar = node('div', 'helio-toolbar');
  toolbar.setAttribute('role', 'toolbar');
  const viewHost = node('div');
  const zoomHost = node('div');
  const viewSwitch = createFrameworkMount(viewHost, () => {}, {
    styles: false,
  });
  const zoomSwitch = createFrameworkMount(zoomHost, () => {}, {
    styles: false,
  });
  const range = node('span', 'helio-range', resourceRange);
  const resourcesLegend = createLegendElement(document, {
    label: 'Resource capacity',
    items: resourceLegend,
    className: 'helio-tools',
  });
  const tools = node('div', 'helio-tools');
  const { grid, panel } = createSchedule();
  let resourcesPanel: ReturnType<typeof createResourcePanel> | undefined;
  let view: DeliveryView = 'tasks';
  let zoom: DeliveryZoom = 'week';
  let selected: ResourceSelection = firstSelection;
  let baseline = true;
  let criticalPath = true;

  function renderToolbar() {
    grid.dataset.scale = zoom;
    const resourcesVisible = view === 'resources';
    toolbar.setAttribute(
      'aria-label',
      resourcesVisible ? 'Resource tools' : 'Gantt tools',
    );
    subtitle.textContent = resourcesVisible ? resourceSubtitle : taskSubtitle;
    panel.hidden = tools.hidden = zoomHost.hidden = resourcesVisible;
    range.hidden = resourcesLegend.hidden = !resourcesVisible;
    viewSwitch.render(SegmentedSwitch, {
      options: [...viewOptions],
      value: view,
      ariaLabel: 'View',
      role: 'tablist',
      onChange: switchView,
    });
    zoomSwitch.render(SegmentedSwitch, {
      options: [...zoomOptions],
      value: zoom,
      ariaLabel: 'Timeline scale',
      role: 'radiogroup',
      onChange: changeZoom,
    });
  }

  async function switchView(next: DeliveryView) {
    view = next;
    renderToolbar();
    resourcesPanel?.panel.remove();
    if (next !== 'resources') return;

    const capacity = await readCapacity(grid);
    if (view !== 'resources' || !shell.isConnected) return;

    resourcesPanel = createResourcePanel(capacity, selected, (value) => {
      selected = value;
    });
    card.append(resourcesPanel.panel);
    resourcesPanel.grid.theme = currentTheme().isDark()
      ? 'darkCompact'
      : 'compact';
    resourcesPanel.select(selected);
  }

  function changeZoom(next: DeliveryZoom) {
    zoom = next;
    void zoomSchedule(grid, zoom);
    renderToolbar();
  }

  function today() {
    if (view === 'tasks') {
      void showReportDate(grid);
    } else {
      selected = { ...selected, date: REPORT_DATE };
      resourcesPanel?.select(selected);
    }
  }

  function updateOverlays() {
    baselineButton.setAttribute('aria-pressed', String(baseline));
    criticalButton.setAttribute('aria-pressed', String(criticalPath));
    applyScheduleOverlays(grid, baseline, criticalPath);
  }

  const baselineButton = action(
    'Baseline',
    () => {
      baseline = !baseline;
      updateOverlays();
    },
    'baseline',
  );
  const criticalButton = action(
    'Critical path',
    () => {
      criticalPath = !criticalPath;
      updateOverlays();
    },
    'critical',
  );
  const conflict = action(
    '1 capacity conflict',
    () => {
      selected = firstSelection;
      void switchView('resources');
    },
    'conflict',
  );
  tools.append(conflict, baselineButton, criticalButton);
  toolbar.append(
    viewHost,
    zoomHost,
    range,
    action('Today', today),
    tools,
    resourcesLegend,
  );
  card.append(toolbar, panel);
  shell.append(header, card);
  parent.append(shell);
  grid.source = tasks.map((task) => ({ ...task }));
  updateOverlays();
  renderToolbar();

  const disconnect = observeCurrentTheme((dark) => {
    shell.classList.toggle('helio--dark', dark);
    grid.theme = dark ? 'darkCompact' : 'compact';
    if (resourcesPanel) resourcesPanel.grid.theme = grid.theme;
  });
  return () => {
    disconnect();
    viewSwitch.destroy();
    zoomSwitch.destroy();
    shell.remove();
  };
}
