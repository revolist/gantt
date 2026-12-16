import '@revolist/ui/styles.css';
import './erp.presentation.scss';
import { createSearchInput } from '@revolist/ui/native';
import moonIcon from '@fortawesome/fontawesome-free/svgs/regular/moon.svg?url';
import sunIcon from '@fortawesome/fontawesome-free/svgs/regular/sun.svg?url';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?url';
import warningIcon from '@fortawesome/fontawesome-free/svgs/solid/triangle-exclamation.svg?url';
import { createSchedulerEngine, type GanttPlugin } from '@revolist/gantt';
import { observeCurrentTheme } from '../../theme';
import {
  industryGridTheme,
  industryPlugins,
} from '../shared/industry-use-case.shared';
import {
  ERP_GANTT_CONFIG,
  ERP_INDUSTRY_DEFINITION as definition,
} from './erp.data';
import {
  detectErpConflicts,
  planErpSafeFixes,
  suggestErpConflictFix,
  type ErpConflict,
  type ErpSafeFix,
} from './erp-conflicts';
import {
  mountErpConflictPanel,
  type ErpConflictPanelItem,
} from './erp-conflict-panel';
import {
  createErpTimelineColumns,
  createErpTimelineConfig,
  erpTimelineBaseRowSize,
  filterErpTimelineRows,
  focusErpTimelineRow,
  getErpGantt,
  searchErpTimeline,
  setErpTimelineZoom,
  showErpToday,
  withErpSearchTags,
  type ErpZoom,
} from './erp-timeline';
import { erpCockpitRows, erpDiagnosticInput } from './erp-diagnostics';
import {
  button,
  element,
  mountNewOrderDialog,
  renderErpBoard,
  renderErpTable,
  timelineSwitch,
  type ErpTranslate,
} from './erp-cockpit-views';

const views = [
  ['tasks', 'Task view'],
  ['resources', 'Resource planning'],
  ['table', 'Table'],
  ['board', 'Board'],
] as const;
type View = (typeof views)[number][0];
const scheduler = createSchedulerEngine();
const scales = [
  ['days', 'Days'],
  ['weeks', 'Weeks'],
  ['months', 'Months'],
] as const;

function configureErpGrid(
  grid: HTMLRevoGridElement,
  blockingRows: ReadonlySet<string>,
) {
  grid.className = 'erp-cockpit-gantt skip-style cell-border';
  grid.hideAttribution = true;
  grid.range = true;
  grid.resize = true;
  grid.rowSize = erpTimelineBaseRowSize({ showBaseline: true });
  grid.rowHeaders = false;
  grid.autoSizeColumn = false;
  grid.gantt = createErpTimelineConfig({
    showBaseline: true,
    showCriticalPath: true,
    zoom: 'days',
    blockingRows,
  });
  grid.ganttDependencies = [...definition.dependencies];
  grid.ganttCalendars = [...definition.calendars];
  grid.ganttResources = [...definition.resources];
  grid.ganttAssignments = [...definition.assignments];
  grid.ganttBaselines = [...definition.baselines];
  grid.columns = createErpTimelineColumns(blockingRows);
  grid.plugins = industryPlugins(definition);
  grid.source = definition.tasks.map(withErpSearchTags);
}

function arrangeCockpit(
  host: HTMLElement,
  panel: HTMLElement,
  t: ErpTranslate,
) {
  const header = element('header', 'erp-cockpit-header');
  const identity = element('div', 'erp-cockpit-identity');
  const label = element('div', 'erp-cockpit-label');
  label.append(
    element('p', '', definition.productLabel),
    element('h1', '', t(definition.title)),
  );
  identity.append(element('span', 'erp-cockpit-brand', definition.mark), label);

  const actions = element('div', 'erp-cockpit-actions');
  const status = element('span', 'erp-cockpit-sync', definition.updatedLabel);
  const { root, input: search } = createSearchInput(document, {
    rootClassName: 'erp-cockpit-search',
    inputAttributes: {
      type: 'search',
      placeholder: t('Search work orders, ops…'),
      'aria-label': t('Search work orders and operations'),
    },
  });
  actions.append(status, root);
  header.append(identity, actions);

  const viewBar = element('div', 'erp-cockpit-viewbar');
  const viewGroup = element('div', 'erp-cockpit-group');
  viewGroup.setAttribute('role', 'group');
  viewGroup.setAttribute('aria-label', t('Production views'));
  viewBar.append(
    viewGroup,
    element(
      'span',
      'erp-cockpit-release',
      t('Release REL-0826 · Work-center plan'),
    ),
  );

  const toolbar = element('div', 'erp-cockpit-toolbar');
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', t('Timeline controls'));
  const supplemental = element('div', 'erp-cockpit-supplemental');
  supplemental.hidden = true;
  const footer = element('footer', 'erp-cockpit-footer');
  const legend = element('div', 'erp-cockpit-legend');
  for (const [label, kind] of [
    ['Done', 'done'],
    ['Active', 'active'],
    ['Ready', 'ready'],
    ['Supplier hold', 'hold'],
    ['Planned', 'planned'],
    ['Baseline', 'baseline'],
    ['Critical path', 'critical'],
    ['Conflict', 'conflict'],
    ['Gate', 'gate'],
    ['Slip', 'slip'],
  ]) {
    const item = element('span', 'erp-cockpit-legend-item');
    item.append(
      element('i', 'erp-cockpit-key erp-cockpit-key--' + kind),
      document.createTextNode(t(label)),
    );
    legend.append(item);
  }
  const summary = element('span', 'erp-cockpit-summary');
  const notice = element('span', 'erp-cockpit-announcement');
  notice.setAttribute('role', 'status');
  footer.append(legend, summary, notice);
  panel.prepend(viewBar, toolbar);
  panel.append(supplemental, footer);
  host.prepend(header);
  return {
    actions,
    search,
    viewGroup,
    toolbar,
    supplemental,
    summary,
    notice,
    destroy: () => {
      for (const part of [header, viewBar, toolbar, supplemental, footer])
        part.remove();
    },
  };
}

export function mountErpCockpit(
  host: HTMLElement,
  panel: HTMLElement,
  t: ErpTranslate = (value) => value,
) {
  host.classList.add('industry-gantt-shell', 'erp-cockpit');
  host.setAttribute('aria-label', t(definition.title));
  const gridElement = panel.querySelector<HTMLRevoGridElement>('revo-grid');
  if (!gridElement) throw new Error('ERP cockpit requires a RevoGrid host');
  const grid = gridElement;
  grid.className = 'erp-cockpit-gantt skip-style cell-border';
  const ui = arrangeCockpit(host, panel, t);
  const events = new AbortController();
  const listen = { signal: events.signal };
  let view: View = 'tasks';
  let zoom: ErpZoom = 'days';
  let showBaseline = true;
  let showCriticalPath = true;
  let problemOnly = false;
  let query = '';
  let plugin: GanttPlugin | undefined;
  let themeOverride: boolean | undefined;
  let dark = false;
  let issues: ErpConflict[] = [];
  let blocking = new Set<string>();
  let signature = '';
  let gridReady = false;
  let destroyed = false;

  function config() {
    if (!gridReady) return;
    grid.gantt = createErpTimelineConfig({
      showBaseline,
      showCriticalPath,
      zoom,
      blockingRows: blocking,
      resourcePlanning: view === 'resources',
    });
    // Update the base after Gantt has added or removed the baseline allowance.
    grid.rowSize = erpTimelineBaseRowSize({
      showBaseline,
      resourcePlanning: view === 'resources',
    });
  }

  function renderSupplemental() {
    const isTimeline = view === 'tasks' || view === 'resources';
    ui.supplemental.hidden = isTimeline;
    grid.hidden = !isTimeline;
    if (isTimeline) return;
    const rows = erpCockpitRows(plugin).filter((row) => {
      const match = [row.name, row.orderNumber, row.workCenter]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase());
      return (
        match &&
        (!problemOnly ||
          issues.some(({ operationId }) => operationId === String(row.id)))
      );
    });
    const render = view === 'table' ? renderErpTable : renderErpBoard;
    ui.supplemental.replaceChildren(render(rows, t, inspect));
  }

  function chooseView(next: View) {
    if (next === view) return;
    const updateResources = (view === 'resources') !== (next === 'resources');
    view = next;
    for (const [id, control] of viewButtons)
      control.setAttribute('aria-pressed', String(id === view));
    renderSupplemental();
    if (updateResources) config();
    syncSearch();
  }

  function inspect(id: string) {
    drawer.close();
    chooseView('tasks');
    // Keep an unrelated filter from hiding the conflict that was explicitly selected.
    query = '';
    ui.search.value = '';
    problemOnly = false;
    filter.setAttribute('aria-pressed', 'false');
    searchErpTimeline(grid, '');
    void applyConflictFilter()
      .then(() => focusErpTimelineRow(grid, id))
      .then((found) => {
        if (!found && !destroyed)
          ui.notice.textContent = t(
            'This operation is no longer in the schedule.',
          );
      });
  }

  function syncSearch() {
    renderSupplemental();
    if (view === 'tasks' || view === 'resources') {
      searchErpTimeline(grid, view === 'resources' ? query : '');
      applyConflictFilter();
    }
  }

  function applyConflictFilter() {
    const ids =
      problemOnly && view === 'tasks'
        ? new Set(issues.map(({ operationId }) => operationId))
        : undefined;
    if (!gridReady) return Promise.resolve();
    return filterErpTimelineRows(grid, ids, view === 'tasks' ? query : '');
  }

  function schedulerAllowsFix(fix: ErpSafeFix) {
    const project = plugin?.getProjectSnapshot();
    if (!project || !plugin) return false;
    const preview = scheduler.recalculate(
      {
        ...project,
        tasks: project.tasks.map((task) =>
          task.id === fix.operationId
            ? { ...task, startDate: fix.startDate, endDate: fix.endDate }
            : task,
        ),
      },
      ERP_GANTT_CONFIG.scheduling,
    );
    if (!preview.ok) return false;
    const updated = preview.tasksById.get(fix.operationId);
    if (
      updated?.startDate.slice(0, 10) !== fix.startDate ||
      updated.endDate.slice(0, 10) !== fix.endDate
    )
      return false;
    return plugin.getScheduledTasks().every((task) => {
      if (task.type === 'summary' || task.id === fix.operationId) return true;
      const next = preview.tasksById.get(task.id);
      return (
        next?.startDate === task.startDate && next.endDate === task.endDate
      );
    });
  }

  function refresh() {
    if (destroyed) return;
    const rows = erpCockpitRows(plugin);
    const input = erpDiagnosticInput(rows, plugin);
    issues = detectErpConflicts(input);
    blocking = new Set(
      issues
        .filter(({ severity }) => severity === 'blocking')
        .map(({ operationId }) => operationId),
    );
    const next = [...blocking].sort().join('|');
    if (signature !== next) {
      signature = next;
      if (gridReady) {
        void grid.updateColumns(createErpTimelineColumns(blocking));
        config();
      }
    }
    const items: ErpConflictPanelItem[] = issues.map((conflict) => {
      const row = rows.find(({ id }) => String(id) === conflict.operationId);
      const parent = rows.find(({ id }) => id === row?.parentId);
      const proposal = suggestErpConflictFix(input, conflict.id);
      const fix = proposal && schedulerAllowsFix(proposal);
      return {
        conflict,
        groupName: parent?.name,
        canApplyFix: !!fix,
        fixLabel: fix ? t('Reschedule safely') : undefined,
      };
    });
    conflictCount.textContent = String(issues.length);
    const orders = new Set(
      rows.flatMap(({ id, orderNumber }) =>
        id === 'erp-release' || !orderNumber ? [] : [orderNumber],
      ),
    );
    ui.summary.textContent = `${rows.length} ${t('rows')} · ${orders.size} ${t('orders')}`;
    const batch = planErpSafeFixes(input).filter(schedulerAllowsFix);
    drawer.update(
      items,
      batch.map(({ conflictId }) => conflictId),
    );
    applyConflictFilter();
    renderSupplemental();
    return items;
  }

  function applyFix(conflict: ErpConflict) {
    if (!plugin) return false;
    const input = erpDiagnosticInput(erpCockpitRows(plugin), plugin);
    const currentIssues = detectErpConflicts(input);
    const current = currentIssues.find(({ id }) => id === conflict.id);
    const fix = current && suggestErpConflictFix(input, current.id);
    if (!fix || !schedulerAllowsFix(fix)) return false;
    return plugin.updateTask(conflict.operationId, {
      startDate: fix.startDate,
      endDate: fix.endDate,
    });
  }

  const drawer = mountErpConflictPanel(host, {
    translate: t,
    releaseLabel: t('Release REL-0826 · checked against the current schedule'),
    onInspect: ({ operationId }) => inspect(operationId),
    onApplyFix: (conflict) => {
      const applied = applyFix(conflict);
      if (applied) ui.notice.textContent = t('Schedule updated.');
      refresh();
      return applied;
    },
    onApplySafeFixes: (conflicts) => {
      let applied = 0;
      for (const conflict of conflicts) if (applyFix(conflict)) applied++;
      const message =
        applied === 1
          ? t('Applied 1 safe fix.')
          : t('Applied {count} safe fixes.').replace(
              '{count}',
              String(applied),
            );
      if (applied) ui.notice.textContent = message;
      refresh();
      return applied ? message : false;
    },
  });
  const conflictControl = button(
    t('Conflicts'),
    () => drawer.open(refresh() ?? [], conflictControl),
    'rv-btn-danger-outline',
  );
  const conflictIcon = element('img', 'erp-cockpit-icon');
  conflictIcon.src = warningIcon;
  conflictIcon.alt = '';
  const conflictCount = element('span', 'erp-cockpit-count', '0');
  conflictControl.prepend(conflictIcon);
  conflictControl.append(conflictCount);
  const filter = button(t('Filter'), () => {
    problemOnly = !problemOnly;
    filter.setAttribute('aria-pressed', String(problemOnly));
    syncSearch();
  });
  filter.setAttribute('aria-pressed', 'false');
  filter.setAttribute('aria-label', t('Filter conflicts'));
  const viewButtons = views.map(([id, label]) => {
    const control = button(t(label), () => chooseView(id), 'rv-choice-chip');
    control.setAttribute('aria-pressed', String(id === view));
    ui.viewGroup.append(control);
    return [id, control] as const;
  });
  const scaleGroup = element('div', 'erp-cockpit-group erp-cockpit-scales');
  scaleGroup.setAttribute('role', 'group');
  scaleGroup.setAttribute('aria-label', t('Timeline scale'));
  const scaleButtons = scales.map(([id, label]) => {
    const control = button(
      t(label),
      () => {
        if (view === 'table' || view === 'board') chooseView('tasks');
        zoom = id;
        for (const [scale, option] of scaleButtons)
          option.setAttribute('aria-pressed', String(scale === zoom));
        void setErpTimelineZoom(grid, zoom);
      },
      'rv-choice-chip',
    );
    control.setAttribute('aria-pressed', String(id === zoom));
    scaleGroup.append(control);
    return [id, control] as const;
  });
  ui.toolbar.append(
    timelineSwitch(t('Baseline'), showBaseline, (value) => {
      showBaseline = value;
      config();
    }),
    timelineSwitch(t('Critical path'), showCriticalPath, (value) => {
      showCriticalPath = value;
      config();
    }),
    scaleGroup,
    button(t('Today'), () => {
      if (view === 'table' || view === 'board') chooseView('tasks');
      void showErpToday(grid);
    }),
    conflictControl,
    filter,
  );
  const newOrderDialog = mountNewOrderDialog(
    host,
    t,
    () => plugin,
    () => {
      chooseView('tasks');
      refresh();
    },
  );
  const themeToggle = button('', () => {
    themeOverride = !dark;
    setTheme(themeOverride);
  });
  themeToggle.classList.add('erp-cockpit-icon-button');
  const themeIcon = element('img', 'erp-cockpit-icon');
  themeIcon.alt = '';
  themeToggle.append(themeIcon);
  themeToggle.setAttribute('aria-label', t('Toggle dark mode'));
  const share = button(t('Share'), () => {
    if (!navigator.clipboard) {
      ui.notice.textContent = t(
        'You can share this showcase using the page address.',
      );
      return;
    }
    void navigator.clipboard.writeText(location.href).then(
      () => {
        ui.notice.textContent = t('Showcase link copied.');
      },
      () => {
        ui.notice.textContent = t(
          'You can share this showcase using the page address.',
        );
      },
    );
  });
  const newOrder = button(
    t('New work order'),
    newOrderDialog.open,
    'rv-btn-primary',
  );
  const addIcon = element('img', 'erp-cockpit-icon');
  addIcon.src = plusIcon;
  addIcon.alt = '';
  newOrder.prepend(addIcon);
  ui.actions.append(themeToggle, share, newOrder);

  function setTheme(value: boolean) {
    dark = value;
    host.dataset.theme = value ? 'dark' : 'light';
    if (gridReady) grid.theme = industryGridTheme(definition, value);
    themeIcon.src = value ? sunIcon : moonIcon;
    themeToggle.setAttribute('aria-pressed', String(value));
  }

  const disconnectTheme = observeCurrentTheme((value) =>
    setTheme(themeOverride ?? value),
  );
  ui.search.addEventListener(
    'input',
    () => {
      query = ui.search.value.trim();
      syncSearch();
    },
    listen,
  );
  let frame = 0;
  function refreshAfterEdit() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      refresh();
    });
  }
  for (const name of [
    'gridedit',
    'afteredit',
    'gantt-task-created',
    'gantt-task-change',
    'gantt-dependency-change',
    'gantt-assignment-change',
    'gantt-calendar-change',
  ]) {
    grid.addEventListener(name, refreshAfterEdit, listen);
  }
  function bindPlugin() {
    if (!gridReady || destroyed || plugin) return;
    void getErpGantt(grid).then((gantt) => {
      if (!destroyed && !plugin && gantt) {
        plugin = gantt;
        refresh();
      }
    });
  }
  grid.addEventListener('aftergridrender', bindPlugin, listen);
  refresh();
  void customElements.whenDefined('revo-grid').then(async () => {
    await grid.componentOnReady();
    if (destroyed) return;
    configureErpGrid(grid, blocking);
    gridReady = true;
    grid.theme = industryGridTheme(definition, dark);
    bindPlugin();
  });
  return () => {
    destroyed = true;
    events.abort();
    cancelAnimationFrame(frame);
    disconnectTheme();
    drawer.destroy();
    newOrderDialog.destroy();
    ui.destroy();
  };
}
