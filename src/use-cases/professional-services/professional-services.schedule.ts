import type { LegendItem } from '@revolist/ui/legend';
import type { ColumnRegular } from '@revolist/revogrid';
import {
  createDefaultTaskTableColumn,
  GanttPlugin,
  type GanttConflictMarkerContext,
  type GanttConflictMarkerPresentation,
  type GanttPluginConfig,
  type GanttTaskBarColorHook,
  type GanttTaskBarContentHook,
  type TimelineZoomLevel,
} from '@revolist/gantt';
import { ExportExcelPlugin } from '@revolist/revogrid-pro';
import { diffInCalendarDays, parseIsoDate } from '@revolist/ui/dates';
import {
  CALENDAR_ID,
  REPORT_DATE,
  PROFESSIONAL_SERVICES_RESOURCES as resources,
  type DeliveryTask,
} from './professional-services.data';

import { consultantPortraits } from './professional-services.portraits';

export const title = 'Client delivery plan';
export const taskSubtitle =
  'Orion Foods and Meridian Bank · August–October 2026 · refreshed 09:15, 8 Sep';
export const viewOptions = [
  { value: 'tasks', label: 'Tasks' },
  { value: 'resources', label: 'Resources' },
] as const;
export type DeliveryView = (typeof viewOptions)[number]['value'];
export const zoomOptions = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;
export type DeliveryZoom = (typeof zoomOptions)[number]['value'];
export const taskLegend: readonly LegendItem[] = [
  {
    id: 'progress',
    label: 'Progress',
    color: 'var(--helio-orion)',
    className: 'helio-legend-progress',
  },
  {
    id: 'milestone',
    label: 'Milestone',
    color: 'var(--helio-orion)',
    className: 'helio-legend-milestone',
  },
  {
    id: 'deadline',
    label: 'Client deadline',
    marker: 'line',
    color: 'var(--helio-risk)',
    className: 'helio-legend-deadline',
  },
  {
    id: 'handoff',
    label: 'Client handoff',
    marker: 'line',
    color: 'var(--helio-risk)',
    className: 'helio-legend-handoff',
  },
  {
    id: 'baseline',
    label: 'Baseline',
    marker: 'line',
    color: 'var(--helio-baseline)',
    className: 'helio-legend-baseline',
  },
];

export const dayLabel = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
    .formatToParts(parseIsoDate(date))
    .map(({ type, value }) =>
      type === 'month' && value === 'Sept' ? 'Sep' : value,
    )
    .join('');

const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('');
export const clientTone = (clientName: string) => {
  if (clientName === 'Orion Foods') return 'orion';
  if (clientName === 'Meridian Bank') return 'meridian';
  return 'portfolio';
};

const statusTone: Record<string, string> = {
  'At risk': 'risk',
  'Capacity risk': 'risk',
  'Action needed': 'risk',
  'In delivery': 'active',
  'In review': 'active',
  Active: 'active',
  'On track': 'healthy',
  Complete: 'muted',
  Planned: 'muted',
  Forecast: 'muted',
};

export const columns: ColumnRegular[] = [
  {
    ...createDefaultTaskTableColumn('name'),
    name: 'Engagement / phase',
    size: 230,
    rowDrag: false,
    cellTemplate: (h, { model }) =>
      h('span', { class: 'helio-task-name', title: model.name }, [
        h('i', {
          class: 'helio-task-dot',
          'data-tone': clientTone(model.clientName),
          'data-summary': model.type === 'summary' ? 'true' : 'false',
          'aria-hidden': 'true',
        }),
        h('span', { class: 'helio-task-name__label' }, model.name),
      ]),
  },
  {
    prop: 'owner',
    name: 'Owner',
    size: 112,
    readonly: true,
    cellTemplate: (h, { model }) => {
      const portrait = consultantPortraits[model.owner];
      const avatar = portrait
        ? h('img', { class: 'helio-avatar', src: portrait, alt: '' })
        : h(
            'span',
            { class: 'helio-avatar', 'aria-hidden': 'true' },
            initials(model.owner),
          );
      return h('span', { class: 'helio-owner', title: model.owner }, [
        avatar,
        model.owner.split(' ')[0],
      ]);
    },
  },
  {
    prop: 'statusLabel',
    name: 'Status',
    size: 104,
    cellProperties: () => ({ class: 'helio-status-cell' }),
    readonly: true,
    cellTemplate: (h, { model }) =>
      h(
        'span',
        { class: `helio-status--${statusTone[model.statusLabel] ?? 'normal'}` },
        model.statusLabel,
      ),
  },
];

const monthHeader = {
  id: 'months',
  unit: 'month',
  formatter: (date: string) => dayLabel(date, { month: 'long' }),
} as const;

const zoomLevels: TimelineZoomLevel[] = [
  {
    id: 'day',
    tickUnit: 'day',
    tickWidth: 42,
    headerRows: [
      monthHeader,
      { id: 'days', unit: 'day', formatter: (date) => dayLabel(date) },
    ],
  },
  {
    id: 'week',
    tickUnit: 'day',
    tickWidth: 11,
    headerRows: [
      monthHeader,
      { id: 'weeks', unit: 'week', formatter: (date) => dayLabel(date) },
    ],
  },
  {
    id: 'month',
    tickUnit: 'month',
    tickWidth: 220,
    headerRows: [{ id: 'years', unit: 'year' }, monthHeader],
  },
];

const taskBarColorHook: GanttTaskBarColorHook = ({ row }) => {
  const task = row as unknown as DeliveryTask;
  const tone = clientTone(task.clientName);
  const risk = row.id === 'orion-uat-readiness';
  const base = risk ? 'risk' : tone;
  const complete = row.percentDone === 100;
  const progress =
    complete && row.type !== 'summary' ? `${base}-completed` : base;
  return {
    className:
      complete && row.type === 'task'
        ? `helio-bar--${base} helio-bar--complete`
        : `helio-bar--${base}`,
    barColor: `var(--helio-${base}${row.type === 'milestone' ? '' : '-soft'})`,
    progressColor: `var(--helio-${progress})`,
    borderColor: risk ? 'var(--helio-risk)' : 'transparent',
  };
};

function deliveryConflictMarker({
  taskId,
  findings,
}: GanttConflictMarkerContext): GanttConflictMarkerPresentation | null {
  if (taskId !== 'orion-uat-readiness') return null;

  const peakByResource = new Map<string, number>();
  let daysLate = 0;
  for (const { schedulerConflict } of findings) {
    if (schedulerConflict?.code === 'resource-overallocation') {
      const { allocatedUnits, resourceId } = schedulerConflict;
      peakByResource.set(
        resourceId,
        Math.max(allocatedUnits, peakByResource.get(resourceId) ?? 0),
      );
    }
    if (schedulerConflict?.code === 'deadline-missed') {
      daysLate = diffInCalendarDays(
        schedulerConflict.deadlineDate,
        schedulerConflict.resolvedFinishDate,
      );
    }
  }

  const details = Array.from(peakByResource, ([resourceId, load]) => {
    const name =
      resources.find(({ id }) => id === resourceId)?.name ?? resourceId;
    return `${name.split(' ')[0]} ${Math.round(load)}%`;
  });
  if (daysLate > 0)
    details.push(
      `${daysLate} ${daysLate === 1 ? 'day' : 'days'} past deadline`,
    );

  return details.length
    ? {
        content: details.join(' · '),
        placement: 'after-label',
        className: 'helio-conflict-badge',
      }
    : null;
}

const deliveryBarContent: GanttTaskBarContentHook = ({
  h,
  row,
  defaultContent,
}) => {
  if (row.type !== 'summary') return defaultContent;

  const live = row.ganttLayout;
  const approved = row.baselineLayout;
  const left = Math.min(live.x, approved?.x ?? live.x);
  const right = Math.max(
    live.x + live.width,
    approved ? approved.x + approved.width : live.x + live.width,
  );
  const percent = Math.round(row.percentDone ?? 0);
  return [
    h('span', {
      class: 'helio-summary-track',
      'aria-hidden': 'true',
      style: {
        left: `${left - live.x}px`,
        width: `${right - left}px`,
        '--helio-summary-progress': `${percent}%`,
      },
    }),
    h(
      'span',
      {
        class: 'helio-summary-label',
        style: { left: `${right - live.x + 14}px` },
        'aria-hidden': 'true',
      },
      `${percent}%`,
    ),
  ];
};

export const plugins = [GanttPlugin, ExportExcelPlugin];
export const gridClass = 'helio-schedule skip-style';

export function scheduleRowSize(showBaseline: boolean) {
  // Gantt reserves 22px per visible baseline. Bind this after the Gantt config
  // so older releases restore their previous row size before applying ours.
  return showBaseline ? 19 : 41;
}

export function scheduleConfig(
  showBaseline: boolean,
  showCriticalPath: boolean,
): GanttPluginConfig {
  return {
    id: 'psa-client-portfolio-q3-2026',
    name: 'Client delivery portfolio · Q3',
    version: '1',
    currency: 'EUR',
    timeZone: 'Europe/Lisbon',
    primaryCalendarId: CALENDAR_ID,
    updatedAt: '2026-09-08T09:15:00Z',
    statusDate: REPORT_DATE,
    timelineRange: { startDate: '2026-08-10', endDate: '2027-12-31' },
    timelinePrecision: 'day',
    zoom: {
      levels: zoomLevels,
      defaultLevelId: 'week',
      wheelZoomEnabled: false,
    },
    initialTimelineWidth: (width) => Math.max(width - 446, width * 0.58),
    paneCollapse: false,
    weekStartsOn: 1,
    allowTaskCreate: false,
    showOffscreenTaskButtons: false,
    scheduling: {
      taskModeDefault: 'manual',
      autoDependencyViolationBehavior: 'warn',
      resourceLeveling: 'warn',
    },
    conflicts: { markerTemplate: deliveryConflictMarker },
    dateFormats: {
      locale: 'en-GB',
      timeZone: 'Europe/Lisbon',
      table: { day: 'numeric', month: 'short' },
    },
    visuals: {
      showBaseline,
      baselineId: 'psa-approved-q3',
      showCriticalPath,
      showDependencies: true,
      showTaskLabels: 'all',
      taskLabelPlacement: 'outside',
      shadeNonWorkingTime: true,
      showTodayLine: false,
      milestoneLines: [
        {
          id: 'helio-report-date',
          date: REPORT_DATE,
          label: '8 Sep',
          color: 'var(--helio-blue)',
        },
      ],
      taskBarColorHook,
      taskBarContentHook: deliveryBarContent,
    },
  };
}

export function applyScheduleOverlays(
  grid: HTMLRevoGridElement | undefined | null,
  baseline: boolean,
  criticalPath: boolean,
) {
  if (!grid) return;

  // Older runtimes restore their cached row size as the baseline is removed.
  grid.gantt = scheduleConfig(baseline, criticalPath);
  grid.rowSize = scheduleRowSize(baseline);
}

export async function getGantt(grid: HTMLRevoGridElement | undefined | null) {
  return (await grid?.getPlugins())?.find(
    (plugin): plugin is GanttPlugin => plugin instanceof GanttPlugin,
  );
}

export async function zoomSchedule(
  grid: HTMLRevoGridElement | undefined | null,
  level: DeliveryZoom,
) {
  (await getGantt(grid))?.setZoomLevel(level);
}

export async function showReportDate(
  grid: HTMLRevoGridElement | undefined | null,
) {
  await (await getGantt(grid))?.scrollToTimelineDate(REPORT_DATE, 0.3);
}
