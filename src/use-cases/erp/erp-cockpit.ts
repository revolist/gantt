import '@revolist/ui/styles.css';
import './erp.presentation.scss';
import {
  badgeClassName,
  createControlId,
  createSearchActionBar,
} from '@revolist/ui/native';
import { MultiSelect } from '@revolist/ui/preact';
import { h } from 'preact';
import { renderPreactInto } from '@revolist/ui/preact-mount';
import moonIcon from '@fortawesome/fontawesome-free/svgs/regular/moon.svg?url';
import sunIcon from '@fortawesome/fontawesome-free/svgs/regular/sun.svg?url';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?url';
import cogIcon from '@fortawesome/fontawesome-free/svgs/solid/gear.svg?url';
import filterIcon from '@fortawesome/fontawesome-free/svgs/solid/filter.svg?url';
import warningIcon from '@fortawesome/fontawesome-free/svgs/solid/triangle-exclamation.svg?url';
import {
  createSchedulerEngine,
  type GanttPlugin,
  type GanttConflictFinding,
  type TaskWorkflowStatus,
} from '@revolist/gantt';
import type { TreeDataPlugin } from '@revolist/revogrid-pro';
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
  createErpStateColumn,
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
  type ErpTimelineIssues,
  type ErpZoom,
} from './erp-timeline';
import { erpCockpitRows, erpDiagnosticInput } from './erp-diagnostics';
import { toGanttFinding } from './erp-conflict-findings';
import {
  button,
  element,
  mountNewOrderDialog,
  mountErpBoard,
  renderErpTable,
  renderErpSegments,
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
  issues: ErpTimelineIssues,
  findings: readonly GanttConflictFinding[],
  dark: boolean,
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
    issues,
    findings,
    dark,
  });
  grid.ganttDependencies = [...definition.dependencies];
  grid.ganttCalendars = [...definition.calendars];
  grid.ganttResources = [...definition.resources];
  grid.ganttAssignments = [...definition.assignments];
  grid.ganttBaselines = [...definition.baselines];
  grid.columns = createErpTimelineColumns(issues);
  grid.plugins = industryPlugins();
  grid.source = definition.tasks.map(withErpSearchTags);
}

function arrangeCockpit(
  host: HTMLElement,
  panel: HTMLElement,
  t: ErpTranslate,
) {
  const actions = element('header', 'erp-cockpit-actions');
  const searchBar = createSearchActionBar(document, {
    className: 'erp-cockpit-search',
    placeholder: t('Search work orders, ops…'),
    label: t('Search work orders and operations'),
  });
  const search = searchBar.input;
  search.type = 'search';
  actions.append(searchBar.element);

  const viewControls = element('div', 'erp-cockpit-view-controls');
  const viewGroup = element('div', 'erp-cockpit-views');
  viewControls.append(viewGroup);

  const toolbar = element('div', 'erp-cockpit-toolbar');
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', t('Timeline controls'));
  const commandBar = element('div', 'erp-cockpit-commandbar');
  commandBar.append(viewControls, toolbar);
  const supplemental = element('div', 'erp-cockpit-supplemental');
  supplemental.hidden = true;
  const boardHost = element('div', 'erp-cockpit-board-host');
  boardHost.hidden = true;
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
  panel.prepend(commandBar);
  panel.append(supplemental, boardHost, footer);
  host.prepend(actions);
  return {
    actions,
    search,
    searchBar,
    viewControls,
    viewGroup,
    toolbar,
    supplemental,
    boardHost,
    summary,
    notice,
    destroy: () => {
      searchBar.destroy();
      for (const part of [actions, commandBar, supplemental, boardHost, footer])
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
  let board: ReturnType<typeof mountErpBoard> | undefined;
  let themeOverride: boolean | undefined;
  let dark = false;
  let issues: ErpConflict[] = [];
  let timelineIssues = new Map<string, ErpConflict[]>();
  let findings: readonly GanttConflictFinding[] = [];
  const decoration = element('style');
  const instance = createControlId('erp-cockpit');
  host.dataset.erpInstance = instance;
  host.append(decoration);
  let signature = '';
  let gridReady = false;
  let destroyed = false;

  function config() {
    if (!gridReady) return;
    grid.gantt = createErpTimelineConfig({
      showBaseline,
      showCriticalPath,
      zoom,
      issues: timelineIssues,
      findings,
      dark,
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
    ui.supplemental.hidden = view !== 'table';
    ui.boardHost.hidden = view !== 'board';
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
    if (view === 'board') {
      board ??= mountErpBoard(
        ui.boardHost,
        industryGridTheme(definition, dark),
        t,
        inspect,
        moveBoardTasks,
      );
      board.setRows(rows);
      return;
    }
    ui.supplemental.replaceChildren(renderErpTable(rows, t, inspect));
  }

  function moveBoardTasks(
    ids: readonly string[],
    workflowStatus: TaskWorkflowStatus,
  ) {
    if (!plugin?.updateTasks(ids, { workflowStatus })) {
      ui.notice.textContent = t('The task status could not be updated.');
      return false;
    }
    // Let Kanban finish its native move before replacing its source.
    refreshAfterEdit();
    return true;
  }

  function chooseView(next: View) {
    if (next === view) return;
    const updateResources = (view === 'resources') !== (next === 'resources');
    view = next;
    renderViewControl();
    updateToolbarVisibility();
    if (updateResources) {
      config();
      if (next !== 'resources') void restoreTaskHierarchy();
    }
    syncSearch();
  }

  async function restoreTaskHierarchy() {
    // The Gantt projection has replaced the resource rows. Rebuild the tree
    // from the task rows without resetting the user's expanded branches.
    const plugins = await grid.getPlugins();
    if (destroyed || view === 'resources') return;
    // The trial Gantt and the showcase can load separate Pro module instances.
    const tree = plugins.find(
      (plugin): plugin is TreeDataPlugin =>
        'getExpandedRowIds' in plugin &&
        typeof plugin.getExpandedRowIds === 'function' &&
        'updateTree' in plugin &&
        typeof plugin.updateTree === 'function',
    );
    await tree?.updateTree('rgRow', false);
  }

  function inspect(id: string) {
    drawer.close();
    chooseView('tasks');
    // Keep an unrelated filter from hiding the conflict that was explicitly selected.
    query = '';
    ui.search.value = '';
    problemOnly = false;
    renderConflictFilter();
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
    const next = new Map<string, ErpConflict[]>();
    const links =
      plugin?.getProjectSnapshot()?.dependencies ?? definition.dependencies;
    const sequenceLinks = new Set<string>();
    for (const issue of issues) {
      const current = next.get(issue.operationId);
      if (current) current.push(issue);
      else next.set(issue.operationId, [issue]);
      if (issue.category !== 'sequence') continue;
      for (const link of links) {
        if (
          link.successorTaskId === issue.operationId &&
          issue.relatedOperationIds.includes(link.predecessorTaskId)
        ) {
          sequenceLinks.add(link.id);
        }
      }
    }
    const selector = Array.from(
      sequenceLinks,
      (id) =>
        `[data-erp-instance="${instance}"] .gantt-dependency[data-dependency-id="${CSS.escape(id)}"]:not(.is-hovered, .is-selected) .gantt-dependency__stroke`,
    ).join(',');
    decoration.textContent = selector
      ? `${selector}{stroke:var(--erp-conflict-arrow);stroke-dasharray:none;stroke-width:1.75px}`
      : '';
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
    const nextSignature = JSON.stringify(items);
    const changed = signature !== nextSignature;
    if (changed) {
      signature = nextSignature;
      timelineIssues = next;
      findings = items.map(({ conflict, canApplyFix }) =>
        toGanttFinding(
          conflict,
          t,
          canApplyFix
            ? {
                label: t('Reschedule safely'),
                apply: () => {
                  if (!applyFix(conflict))
                    throw new Error('The schedule changed');
                  refresh();
                },
              }
            : undefined,
        ),
      );
      if (gridReady) {
        // Only State depends on these findings. Updating Operation here would
        // overwrite the cell properties Gantt added when it configured the tree.
        void grid.updateColumns([createErpStateColumn(timelineIssues)]);
        config();
      }
    }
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
    () => {
      if (view !== 'tasks') chooseView('tasks');
      if (query || problemOnly) {
        query = '';
        ui.search.value = '';
        problemOnly = false;
        renderConflictFilter();
        syncSearch();
      }
      refresh();
      plugin?.openConflicts();
    },
    'rv-btn-danger',
  );
  const conflictIcon = element('span', 'erp-cockpit-alert-icon');
  conflictIcon.style.maskImage = `url(${JSON.stringify(warningIcon)})`;
  conflictIcon.setAttribute('aria-hidden', 'true');
  const conflictCount = element(
    'span',
    badgeClassName({ shape: 'rounded' }) + ' erp-cockpit-count',
    '0',
  );
  conflictControl.classList.add('erp-cockpit-conflicts');
  conflictControl.prepend(conflictIcon);
  conflictControl.append(conflictCount);
  const filter = button('', () => {
    problemOnly = !problemOnly;
    renderConflictFilter();
    if (problemOnly && view === 'resources') {
      chooseView('tasks');
      return;
    }
    syncSearch();
  });
  filter.setAttribute('aria-label', t('Filter conflicts'));
  filter.classList.add('erp-cockpit-filter');
  const funnel = element('img', 'erp-cockpit-icon');
  funnel.src = filterIcon;
  funnel.alt = '';
  const filterLabel = element('span');
  function renderConflictFilter() {
    filter.setAttribute('aria-pressed', String(problemOnly));
    filterLabel.textContent = t(problemOnly ? 'Conflicts only' : 'No conflict');
  }
  filter.append(funnel, filterLabel);
  renderConflictFilter();
  ui.searchBar.setActions([filter]);
  const viewOptions = views.map(([value, label]) => ({
    value,
    label: t(label),
  }));
  function renderViewControl() {
    renderErpSegments(ui.viewGroup, {
      ariaLabel: t('Production views'),
      value: view,
      options: viewOptions,
      onChange: chooseView,
    });
  }

  const scaleGroup = element('div', 'erp-cockpit-scales');
  const scaleOptions = scales.map(([value, label]) => ({
    value,
    label: t(label),
  }));
  function renderScaleControl() {
    renderErpSegments(scaleGroup, {
      ariaLabel: t('Timeline scale'),
      value: zoom,
      options: scaleOptions,
      onChange: (next) => {
        if (view === 'table' || view === 'board') chooseView('tasks');
        zoom = next;
        renderScaleControl();
        if (view === 'resources') config();
        void setErpTimelineZoom(grid, zoom);
      },
    });
  }
  renderViewControl();
  renderScaleControl();

  const settings = element('div', 'erp-cockpit-settings');
  const timelineOptions = [
    { value: 'baseline', label: t('Baseline') },
    { value: 'critical-path', label: t('Critical path') },
  ];
  function renderSettings() {
    const value = [
      ...(showBaseline ? ['baseline'] : []),
      ...(showCriticalPath ? ['critical-path'] : []),
    ];
    renderPreactInto(
      settings,
      h(MultiSelect<string>, {
        source: timelineOptions,
        value,
        config: {
          ariaLabel: t('Timeline settings'),
          portalTarget: host,
          popupClassName: 'erp-cockpit-settings-popup',
          nativeTabNavigation: true,
        },
        triggerAttributes: { title: t('Timeline settings') },
        renderSelectedValue: (create) =>
          create('img', {
            src: cogIcon,
            alt: '',
            class: 'erp-cockpit-icon',
          }),
        onChange: (selection) => {
          const selected = Array.isArray(selection) ? selection : [selection];
          showBaseline = selected.includes('baseline');
          showCriticalPath = selected.includes('critical-path');
          config();
          renderSettings();
        },
      }),
    );
  }
  renderSettings();
  const today = button(t('Today'), () => void showErpToday(grid));
  function updateToolbarVisibility() {
    const timelineView = view === 'tasks' || view === 'resources';
    scaleGroup.hidden = !timelineView;
    today.hidden = !timelineView;
    settings.hidden = view !== 'tasks';
  }
  ui.toolbar.append(
    scaleGroup,
    today,
    settings,
    conflictControl,
    button(t('Conflict tools'), () => drawer.open(refresh() ?? [])),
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
  const newOrder = button('', newOrderDialog.open, 'rv-btn-solid');
  newOrder.classList.add('erp-cockpit-icon-button');
  newOrder.setAttribute('aria-label', t('New work order'));
  newOrder.title = t('New work order');
  const addIcon = element('img', 'erp-cockpit-icon');
  addIcon.src = plusIcon;
  addIcon.alt = '';
  newOrder.append(addIcon);
  ui.actions.append(themeToggle);
  ui.viewControls.prepend(newOrder);

  function setTheme(value: boolean) {
    dark = value;
    host.dataset.theme = value ? 'dark' : 'light';
    host.dataset.rvColorScheme = host.dataset.theme;
    if (gridReady) {
      grid.theme = industryGridTheme(definition, value);
      config();
    }
    if (board) board.grid.theme = industryGridTheme(definition, value);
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
        signature = '';
        refresh();
      }
    });
  }
  grid.addEventListener('aftergridrender', bindPlugin, listen);
  refresh();
  queueMicrotask(() => {
    if (destroyed) return;
    configureErpGrid(grid, timelineIssues, findings, dark);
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
    board?.destroy();
    newOrderDialog.destroy();
    renderPreactInto(settings, null);
    renderPreactInto(ui.viewGroup, null);
    renderPreactInto(scaleGroup, null);
    decoration.remove();
    ui.destroy();
  };
}
