import type { ColumnRegular } from '@revolist/revogrid';
import warningIcon from '@fortawesome/fontawesome-free/svgs/solid/triangle-exclamation.svg?url';
import {
  createDefaultTaskTableColumn,
  GANTT_SEARCH_EVENT,
  GanttPlugin,
  type GanttGridRow,
  type GanttPluginConfig,
  type GanttSearchEventDetail,
  type GanttTaskBarColor,
  type GanttTaskSourceRow,
  type TimelineZoomLevel,
} from '@revolist/gantt';
import {
  getIsoWeekNumber,
  parseIsoDate,
  TreeDataPlugin,
} from '@revolist/revogrid-pro';
import { badgeClassName } from '@revolist/ui';
import { ERP_GANTT_CONFIG } from './erp.data';
import type { ErpConflict } from './erp-conflicts';

function describeScheduleFindings(findings: readonly ErpConflict[]): string {
  return findings
    .map(({ title, detail }) => title + '\n' + detail)
    .join('\n\n');
}

export type ErpTimelineIssues = ReadonlyMap<string, readonly ErpConflict[]>;

export type ErpZoom = 'days' | 'weeks' | 'months';

export const ERP_STATUS_DATE = ERP_GANTT_CONFIG.statusDate ?? '2026-08-26';

const zoomIds = {
  days: 'day-week',
  weeks: 'week-month',
  months: 'month-quarter',
} as const;

const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const zoomLevels: readonly TimelineZoomLevel[] = [
  {
    id: zoomIds.days,
    label: 'Days',
    tickUnit: 'day',
    tickWidth: 28,
    highlightVisibility: { weekends: true, holidays: true },
    headerRows: [
      {
        id: 'week',
        unit: 'week',
        formatter: (start) => {
          const date = parseIsoDate(start);
          return `${shortDate.format(date)} W${getIsoWeekNumber(date)}`;
        },
      },
      {
        id: 'day',
        unit: 'day',
        formatter: (start) => String(parseIsoDate(start).getUTCDate()),
      },
    ],
  },
  {
    id: zoomIds.weeks,
    label: 'Weeks',
    tickUnit: 'week',
    tickWidth: 78,
    highlightVisibility: { weekends: false, holidays: false },
    headerRows: [
      { id: 'month', unit: 'month' },
      {
        id: 'week',
        unit: 'week',
        formatter: (start) => `W${getIsoWeekNumber(parseIsoDate(start))}`,
      },
    ],
  },
  {
    id: zoomIds.months,
    label: 'Months',
    tickUnit: 'month',
    tickWidth: 106,
    highlightVisibility: { weekends: false, holidays: false },
    headerRows: [
      { id: 'quarter', unit: 'quarter' },
      { id: 'month', unit: 'month' },
    ],
  },
];

type State =
  | 'done'
  | 'active'
  | 'ready'
  | 'hold'
  | 'planned'
  | 'gate'
  | 'booked'
  | 'commit'
  | 'risk'
  | 'conflict'
  | 'on-plan';

const states: Readonly<Record<string, readonly [State, string, string]>> = {
  Complete: ['done', 'Done', 'done'],
  Running: ['active', 'Active', 'in-progress'],
  Ready: ['ready', 'Ready', 'not-started'],
  Blocked: ['hold', 'Hold', 'blocked'],
  'Supplier hold': ['hold', 'Hold', 'blocked'],
  Queued: ['planned', 'Plan', 'not-started'],
  Planned: ['planned', 'Plan', 'not-started'],
  Gate: ['gate', 'Gate', 'not-started'],
  Booked: ['booked', 'Booked', 'not-started'],
  Committed: ['commit', 'Commit', 'not-started'],
  'At risk': ['risk', 'At risk', 'blocked'],
  'On schedule': ['on-plan', 'On plan', 'in-progress'],
};

export function erpOperationState(row: {
  statusLabel?: string;
  workflowStatusKey?: string;
  workflowStatus?: string;
  taskKind?: string;
}): readonly [State, string, string] {
  const status = row.workflowStatusKey ?? row.workflowStatus;
  const authoredState = row.statusLabel ? states[row.statusLabel] : undefined;
  if (authoredState && (!status || status === authoredState[2])) {
    return authoredState;
  }

  switch (status) {
    case 'done':
      return states.Complete;
    case 'in-progress':
      return states.Running;
    case 'blocked':
      return states.Blocked;
    default:
      return row.taskKind === 'milestone' ? states.Gate : states.Planned;
  }
}

export function createErpTimelineColumns(
  issues?: ErpTimelineIssues,
): ColumnRegular[] {
  return [
    {
      ...createDefaultTaskTableColumn('name'),
      name: 'Operation',
      size: 304,
      cellProperties: ({ model }) => ({ title: model.name }),
    },
    {
      prop: 'orderNumber',
      name: 'Order',
      size: 103,
      readonly: true,
      cellTemplate: (h, { model }) =>
        h('span', { class: 'erp-work-order' }, model.orderNumber ?? '—'),
    },
    {
      prop: 'workCenter',
      name: 'Work center',
      size: 119,
      readonly: true,
      cellTemplate: (h, { model }) =>
        h(
          'span',
          { class: 'erp-work-center', title: model.workCenter },
          model.workCenter ?? '—',
        ),
    },
    {
      prop: 'statusLabel',
      name: 'State',
      size: 101,
      readonly: true,
      cellTemplate: (h, { model }) => {
        const [state, label] = erpOperationState(model);
        const markers = issues?.get(String(model.id)) ?? [];
        const tone = markers.some(({ severity }) => severity === 'blocking')
          ? 'blocking'
          : 'warning';
        return h('span', { class: 'erp-state-cell' }, [
          h(
            'span',
            {
              class: `${badgeClassName({ variant: 'neutral' })} erp-state erp-state--${state}`,
              title: label,
            },
            label,
          ),
          markers.length
            ? h(
                'span',
                {
                  class: `erp-state-issue erp-issue-pill erp-issue-pill--${tone}`,
                  title: markers.map(({ title }) => title).join(', '),
                  'aria-label': `${markers.length} schedule findings`,
                },
                String(markers.length),
              )
            : null,
        ]);
      },
    },
  ];
}

const barPalettes: Record<State, readonly [string, string, string?]> = {
  done: ['#178456', '#116e47'],
  active: ['#4d63eb', '#3447ac'],
  'on-plan': ['#4d63eb', '#3447ac'],
  ready: ['#087f88', '#07636b'],
  booked: ['#087f88', '#07636b'],
  hold: ['#c72f32', '#a72226'],
  risk: ['#e5484d', '#a92c36'],
  conflict: ['#6b7280', '#4b5563'],
  planned: ['#f8f9fc', '#c8cfe1', '#394154'],
  gate: ['#7859ef', '#6242dc'],
  commit: ['#b95608', '#8a4207'],
};

const mutedBarPalettes: typeof barPalettes = {
  done: ['#496457', '#374c42'],
  active: ['#606060', '#484848'],
  'on-plan': ['#666666', '#4b4b4b'],
  ready: ['#536660', '#3c5249'],
  booked: ['#536660', '#3c5249'],
  hold: ['#944952', '#79363e'],
  risk: ['#98545b', '#733b42'],
  conflict: ['#666666', '#474747'],
  planned: ['#404040', '#343434', '#efefef'],
  gate: ['#929292', '#707070', '#191919'],
  commit: ['#8c6747', '#725236'],
};

function cockpitBarColors(
  row: GanttGridRow & { statusLabel?: string },
  dark: boolean,
): GanttTaskBarColor {
  const [state] = erpOperationState(row);
  const [barColor, progressColor, textColor = '#fff'] = (
    dark ? mutedBarPalettes : barPalettes
  )[state];

  return { barColor, progressColor, textColor, className: `erp-bar--${state}` };
}

export interface ErpTimelineOptions {
  readonly showBaseline: boolean;
  readonly showCriticalPath: boolean;
  readonly zoom: ErpZoom;
  readonly resourcePlanning?: boolean;
  readonly issues?: ErpTimelineIssues;
  readonly dark?: boolean;
}

export function erpTimelineBaseRowSize({
  showBaseline,
  resourcePlanning,
}: Pick<ErpTimelineOptions, 'showBaseline' | 'resourcePlanning'>): number {
  const rowSize = 44;
  // Gantt reserves 22px for the one approved baseline in the task view.
  const baselineAllowance = showBaseline && !resourcePlanning ? 22 : 0;
  return rowSize - baselineAllowance;
}

export function createErpTimelineConfig({
  showBaseline,
  showCriticalPath,
  zoom,
  resourcePlanning,
  issues,
  dark = false,
}: ErpTimelineOptions): GanttPluginConfig {
  return {
    ...ERP_GANTT_CONFIG,
    zoomPreset: zoomIds[zoom],
    zoom: { levels: zoomLevels, defaultLevelId: zoomIds[zoom] },
    initialTimelineWidth: '54%',
    paneCollapse: false,
    allowTaskCreate: true,
    taskCreateRow: false,
    scrollToTaskOnCellClick: true,
    timelinePadding: false,
    resourcePlanning: resourcePlanning
      ? {
          enabled: true,
          loadGranularity: zoom === 'days' ? 'day' : 'week',
          overAllocationDisplay: 'highlight',
        }
      : undefined,
    visuals: {
      ...ERP_GANTT_CONFIG.visuals,
      showBaseline,
      showCriticalPath,
      showMilestoneLines: false,
      showTaskLabels: 'tasks',
      taskLabelPlacement: 'auto',
      timeRanges: [],
      taskBarColorHook: ({ row }) => cockpitBarColors(row, dark),
      dependencyTooltipHook: ({ dependency, defaultTooltip }) => {
        const sequenceFindings = (
          issues?.get(dependency.successorTaskId) ?? []
        ).filter(
          ({ category, relatedOperationIds }) =>
            category === 'sequence' &&
            relatedOperationIds.includes(dependency.predecessorTaskId),
        );
        return sequenceFindings.length
          ? defaultTooltip + '\n\n' + describeScheduleFindings(sequenceFindings)
          : undefined;
      },
      taskBarContentHook: ({ h, row, defaultContent }) => {
        if (row.taskKind !== 'task') return defaultContent;
        const findings = issues?.get(row.id) ?? [];
        const slip = showBaseline ? (row.finishVarianceDays ?? 0) : 0;
        const remaining =
          slip > 0
            ? findings.filter(({ kind }) => kind !== 'baseline-slip')
            : findings;
        if (!remaining.length && slip <= 0) return defaultContent;
        const tone = remaining.some(({ severity }) => severity === 'blocking')
          ? 'blocking'
          : 'warning';
        return [
          ...defaultContent,
          h('span', { class: 'erp-timeline-markers' }, [
            remaining.length
              ? h(
                  'span',
                  {
                    class: `erp-issue-pill erp-issue-pill--${tone}`,
                    'tooltip-type': 'erp-conflict',
                    'data-tooltip': describeScheduleFindings(remaining),
                    'aria-label': `${remaining.length} schedule findings for ${row.name}`,
                    tabIndex: 0,
                  },
                  [
                    h('span', {
                      class: 'erp-cockpit-alert-icon',
                      'aria-hidden': 'true',
                      style: {
                        maskImage: `url(${JSON.stringify(warningIcon)})`,
                      },
                    }),
                    h('span', {}, String(remaining.length)),
                  ],
                )
              : null,
            slip > 0
              ? h(
                  'span',
                  {
                    class: 'erp-issue-pill erp-issue-pill--slip',
                    'tooltip-type': 'erp-conflict',
                    'data-tooltip':
                      findings.find(({ kind }) => kind === 'baseline-slip')
                        ?.detail ??
                      `${row.name} finishes ${Math.round(slip * 10) / 10} days after baseline.`,
                    'aria-label': 'Slip vs baseline',
                    tabIndex: 0,
                  },
                  `+${Math.round(slip * 10) / 10}d`,
                )
              : null,
          ]),
        ];
      },
    },
  };
}

type ErpSearchRow = GanttTaskSourceRow & {
  readonly orderNumber?: string;
  readonly workCenter?: string;
  readonly machine?: string;
};

/** Native Gantt search indexes tags, including these ERP-specific identifiers. */
export function withErpSearchTags<T extends ErpSearchRow>(row: T): T {
  const tags = [row.orderNumber, row.workCenter, row.machine].filter(
    (tag): tag is string => Boolean(tag),
  );
  return { ...row, tags: [...new Set([...(row.tags ?? []), ...tags])] };
}

export async function getErpGantt(grid: HTMLRevoGridElement) {
  return (await grid.getPlugins()).find(
    (plugin): plugin is GanttPlugin => plugin instanceof GanttPlugin,
  );
}

export function searchErpTimeline(
  grid: HTMLRevoGridElement,
  query: string,
): void {
  grid.dispatchEvent(
    new CustomEvent<GanttSearchEventDetail>(GANTT_SEARCH_EVENT, {
      detail: { query },
    }),
  );
}

export async function setErpTimelineZoom(
  grid: HTMLRevoGridElement,
  zoom: ErpZoom,
): Promise<boolean> {
  const gantt = await getErpGantt(grid);
  if (!gantt) return false;
  const level = zoomIds[zoom];
  return gantt.getZoomLevel().id === level || gantt.setZoomLevel(level);
}

export async function showErpToday(
  grid: HTMLRevoGridElement,
): Promise<boolean> {
  const gantt = await getErpGantt(grid);
  return (await gantt?.scrollToTimelineDate(ERP_STATUS_DATE)) ?? false;
}

function parentIdsForRow(
  parents: ReadonlyMap<string, GanttGridRow['parentId']>,
  rowId: string,
) {
  const ancestors = new Set<string>();
  let parent = parents.get(rowId);
  while (parent && parent !== rowId && !ancestors.has(parent)) {
    ancestors.add(parent);
    parent = parents.get(parent);
  }
  return ancestors;
}

export async function focusErpTimelineRow(
  grid: HTMLRevoGridElement,
  rowId: string,
): Promise<boolean> {
  const plugins = await grid.getPlugins();
  const gantt = plugins.find(
    (plugin): plugin is GanttPlugin => plugin instanceof GanttPlugin,
  );
  const task = gantt?.getScheduledTasks().find(({ id }) => id === rowId);
  if (!gantt || !task) return false;

  const rows = (await grid.getSource()) as GanttGridRow[];
  const tree = plugins.find(
    (plugin): plugin is TreeDataPlugin => plugin instanceof TreeDataPlugin,
  );
  const parents = new Map(rows.map(({ id, parentId }) => [id, parentId]));
  tree?.expandRowsById(parentIdsForRow(parents, rowId));

  const visible = (await grid.getVisibleSource()) as GanttGridRow[];
  const rowIndex = visible.findIndex(({ id }) => id === rowId);
  if (rowIndex < 0) return false;
  await grid.scrollToRow(rowIndex);
  const cell = { x: 0, y: rowIndex };
  await grid.setCellsFocus(cell, cell);
  return gantt.scrollToTimelineDate(task.startDate);
}

const latestErpFilter = new WeakMap<HTMLRevoGridElement, symbol>();

/** Keep matching branches and their ancestors visible when filtering the timeline. */
export async function filterErpTimelineRows(
  grid: HTMLRevoGridElement,
  conflictIds?: ReadonlySet<string>,
  query = '',
): Promise<void> {
  const request = Symbol();
  latestErpFilter.set(grid, request);
  const hidden: Record<number, boolean> = {};
  const search = query.toLowerCase();
  if (conflictIds || search) {
    type SearchRow = GanttGridRow & {
      orderNumber?: string;
      workCenter?: string;
      machine?: string;
    };
    const rows = (await grid.getSource()) as SearchRow[];
    const parents = new Map(rows.map(({ id, parentId }) => [id, parentId]));
    const hits = new Set(
      rows
        .filter((row) =>
          [row.name, row.orderNumber, row.workCenter, row.machine]
            .join(' ')
            .toLowerCase()
            .includes(search),
        )
        .map(({ id }) => id),
    );
    const visible = new Set<string>();
    const expand = new Set<string>();
    for (const { id } of rows) {
      if (conflictIds && !conflictIds.has(id)) continue;
      const ancestors = parentIdsForRow(parents, id);
      if (
        search &&
        !hits.has(id) &&
        ![...ancestors].some((parent) => hits.has(parent))
      )
        continue;
      visible.add(id);
      for (const parent of ancestors) {
        visible.add(parent);
        if (search) expand.add(parent);
      }
    }
    if (expand.size) {
      const tree = (await grid.getPlugins()).find(
        (plugin): plugin is TreeDataPlugin => plugin instanceof TreeDataPlugin,
      );
      if (latestErpFilter.get(grid) !== request) return;
      tree?.expandRowsById(expand);
    }
    rows.forEach(({ id }, index) => {
      if (!visible.has(id)) hidden[index] = true;
    });
  }
  if (latestErpFilter.get(grid) === request)
    await grid.addTrimmed(hidden, 'erp-conflicts');
}
