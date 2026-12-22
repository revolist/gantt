import { createGanttColumnPreset, GanttPlugin } from '@revolist/gantt';
import type { ColumnData, ColumnRegular } from '@revolist/revogrid';
import { ColumnStretchPlugin } from '@revolist/revogrid-pro';
import type { LegendItem } from '@revolist/ui/legend';
import { avatarTemplate, getAvatarInitials } from '@revolist/ui/native';
import teamIcon from '@fortawesome/fontawesome-free/svgs/solid/users.svg?url';
import labIcon from '@fortawesome/fontawesome-free/svgs/solid/flask.svg?url';
import { parseIsoDate } from '@revolist/ui/dates';
import { formatMessage, labels, locale } from './resource-planning.locale';

export { labels } from './resource-planning.locale';
import {
  bookingLabel,
  capacityPeriod,
  type CapacityRow,
  type CapacityScale,
} from './resource-planning.capacity';
import { RESOURCE_PLANNING_INDUSTRY_DEFINITION as definition } from './resource-planning.data';
import { industryPlugins } from '../shared/industry-use-case.shared';
import { createIndustryGanttConfig } from '../shared/industry-use-case.types';

export const viewOptions = [
  { value: 'tasks', label: labels.tasks },
  { value: 'resources', label: labels.resources },
];
export const scaleOptions = [
  { value: 'day', label: labels.day },
  { value: 'week', label: labels.week },
  { value: 'month', label: labels.month },
];
export const allRoles = '__all__';
export const rolePickerConfig = {
  ariaLabel: labels.role,
  search: false,
  overflowTooltip: true,
  topLayer: true,
};

export function roleOptions(roles: readonly string[]) {
  return [
    { value: allRoles, label: labels.allRoles },
    ...[...new Set(roles)].sort().map((role) => ({ value: role, label: role })),
  ];
}

export function selectedRole(value: unknown) {
  return typeof value === 'string' && value !== allRoles ? value : '';
}

export const capacityLegend: LegendItem[] = [
  { id: 'part', label: labels.partlyBooked, color: 'var(--pace-part)' },
  { id: 'full', label: labels.fullyBooked, color: 'var(--pace-full)' },
  { id: 'over', label: labels.overCapacity, color: 'var(--pace-over)' },
  {
    id: 'free',
    label: labels.free,
    color: 'var(--pace-border)',
    marker: 'outline',
  },
  { id: 'closed', label: labels.nonWorking, color: 'var(--pace-closed)' },
];

export const tasks = definition.tasks;
export const resources = [...definition.resources];
export const assignments = [...definition.assignments];
export const calendars = [...definition.calendars];
export const dependencies = [...definition.dependencies];
export const baselines = [...definition.baselines];
export const capacityPlugins = [ColumnStretchPlugin];
export const taskPlugins = industryPlugins();
export const taskColumns = createGanttColumnPreset('core').filter(
  ({ prop }) => prop === 'name' || prop === 'startDate' || prop === 'endDate',
);

export function scheduleConfig(
  baseline: boolean,
  critical: boolean,
  leveled: boolean,
) {
  const gantt = createIndustryGanttConfig(definition, baseline, critical);
  return {
    ...gantt,
    resourcePlanning: { ...gantt.resourcePlanning, enabled: false },
    scheduling: {
      ...gantt.scheduling,
      resourceLeveling: leveled ? ('auto' as const) : ('warn' as const),
    },
  };
}

export async function readProject(
  grid: HTMLRevoGridElement | null | undefined,
) {
  const plugins = await grid?.getPlugins();
  const gantt = plugins?.find(
    (plugin): plugin is GanttPlugin => plugin instanceof GanttPlugin,
  );
  return gantt?.getProjectSnapshot();
}

export function levelingResult(moved: number, conflicts: number) {
  if (!moved && !conflicts) return labels.noConflicts;
  const number = new Intl.NumberFormat(locale);
  return formatMessage(labels.leveling, {
    moved: number.format(moved),
    conflicts: number.format(conflicts),
  });
}

function resourceAvatar(
  h: Parameters<NonNullable<ColumnRegular['cellTemplate']>>[0],
  row: CapacityRow,
) {
  if (row.avatarUrl)
    return avatarTemplate(h, {
      value: row.avatarUrl,
      initials: getAvatarInitials(row.name),
      label: '',
      size: 28,
    });
  const icon = row.id === 'test-lab-a' ? labIcon : teamIcon;
  return h('span', { class: 'pace-resource-icon' }, [
    h('img', { src: icon, alt: '', width: 14, height: 14 }),
  ]);
}

function resourceColumn(): ColumnRegular {
  return {
    prop: 'name',
    name: labels.resource,
    size: 232,
    pin: 'colPinStart',
    columnTemplate: (h) =>
      h('span', { class: 'pace-resource-head' }, [
        h('span', {}, labels.resource),
        h('span', {}, labels.load),
      ]),
    cellTemplate: (h, { model }) => {
      const row = model as CapacityRow;
      return h('div', { class: 'pace-resource' }, [
        row.role ? resourceAvatar(h, row) : null,
        h('span', { class: 'pace-resource-name' }, [
          h(
            'span',
            { class: 'pace-resource-label', title: row.name },
            row.name,
          ),
          row.role ? h('small', { title: row.role }, row.role) : null,
        ]),
        h(
          'span',
          {
            class: {
              'pace-resource-load': true,
              'pace-load-alert': row.total.overloaded,
            },
          },
          `${row.total.percent}%`,
        ),
      ]);
    },
  };
}

type Period = ReturnType<typeof capacityPeriod>;

function bucketColumn(
  bucket: Period['buckets'][number],
  scale: CapacityScale,
): ColumnRegular {
  return {
    prop: bucket.start,
    name: bucket.label,
    minSize: capacityGridColumnSize(scale),
    columnProperties: () => ({ class: 'pace-bucket-header' }),
    cellTemplate: (h, { model }) => {
      const row = model as CapacityRow;
      const load = row.cells[bucket.start];
      const summary = !row.role;
      const visible = load.booked > 0 || (summary && load.capacity > 0);
      return h(
        'span',
        {
          class: 'pace-load',
          title: bookingLabel(load),
          'aria-label': `${row.name}, ${bucket.label}, ${bookingLabel(load)}`,
        },
        visible ? `${load.percent}%` : '',
      );
    },
    cellProperties: ({ model }) => {
      const row = model as CapacityRow;
      return {
        class: {
          'pace-bucket-cell': true,
          [`pace-load--${row.cells[bucket.start].tone}`]: true,
          'pace-load--total': !row.role,
        },
      };
    },
  };
}

export function capacityColumns(
  { buckets }: Period,
  scale: CapacityScale,
): ColumnData {
  const columns = buckets.map((bucket) => bucketColumn(bucket, scale));
  if (scale !== 'day') return [resourceColumn(), ...columns];
  const groups = [0, 7].map((start) => {
    const formatter = new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
    });
    const first = parseIsoDate(buckets[start].start);
    const last = parseIsoDate(buckets[start + 6].end);
    return {
      name: formatter.formatRange(first, last),
      children: columns.slice(start, start + 7),
    };
  });
  return [resourceColumn(), ...groups];
}

export function capacityGridHeight(count: number, scale: CapacityScale) {
  return (count + 1) * 44 + (scale === 'day' ? 64 : 32) + 16;
}

export function capacityGridColumnSize(scale: CapacityScale) {
  return scale === 'day' ? 53 : 85;
}
