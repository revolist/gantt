import {
  createSchedulerEngine,
  createTaskGridScaleConfig,
  createTaskGridSource,
  InMemoryAssignmentStore,
  InMemoryResourceStore,
  InMemoryTaskStore,
  type GanttGridRow,
  type ProjectSnapshot,
} from '@revolist/gantt';
import {
  addDays,
  diffInCalendarDays,
  endOfMonth,
  parseIsoDate,
  startOfMonth,
  type ISODateString,
} from '@revolist/ui/dates';
import { RESOURCE_PLANNING_INDUSTRY_DEFINITION as definition } from './resource-planning.data';

import { formatMessage, labels, locale } from './resource-planning.locale';

export const initialDate: ISODateString = '2026-09-28';
export type CapacityScale = 'day' | 'week' | 'month';
export type PlanningView = 'tasks' | 'resources';

const dayLabel = new Intl.DateTimeFormat(locale, {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
});
const weekdayLabel = new Intl.DateTimeFormat(locale, {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
});
const monthLabel = new Intl.DateTimeFormat(locale, {
  timeZone: 'UTC',
  month: 'short',
  year: 'numeric',
});
const rangeLabel = new Intl.DateTimeFormat(locale, {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
function teamCell(items: readonly Hours[]) {
  const hours = sumHours(items);
  return cell({ ...hours, overloaded: hours.booked > hours.capacity });
}

const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
const dateRange = (start: ISODateString, end: ISODateString) =>
  rangeLabel.formatRange(parseIsoDate(start), parseIsoDate(end));

export function createInitialProject(): ProjectSnapshot {
  const {
    gantt,
    tasks,
    dependencies,
    calendars,
    resources,
    assignments,
    baselines,
  } = definition;
  return {
    id: gantt.id,
    name: gantt.name,
    version: gantt.version,
    currency: gantt.currency,
    timeZone: gantt.timeZone,
    primaryCalendarId: gantt.primaryCalendarId,
    updatedAt: gantt.updatedAt,
    statusDate: gantt.statusDate,
    dependencies,
    calendars,
    resources,
    assignments,
    baselines,
    tasks: tasks.map((task, index) => ({
      ...task,
      projectId: gantt.id,
      wbsCode: String(index + 1),
      endDate: task.endDate ?? task.startDate,
      duration: Number(task.duration ?? 0) * 8,
      durationUnit: 'day',
      progressPercent: task.percentDone ?? 0,
      isCritical: false,
    })) as ProjectSnapshot['tasks'],
  };
}

export function projectCapacity(project: ProjectSnapshot, leveled: boolean) {
  const result = createSchedulerEngine().recalculate(project, {
    ...definition.gantt.scheduling,
    resourceLeveling: leveled ? 'auto' : 'warn',
  });
  const { scale } = createTaskGridScaleConfig(result, 'day-week');
  const rows = createTaskGridSource(
    project,
    new InMemoryTaskStore(project.tasks),
    new InMemoryResourceStore(project.resources),
    new InMemoryAssignmentStore(project.assignments),
    scale,
    result,
    { resourcePlanning: { enabled: true, loadGranularity: 'day' } },
  ) as unknown as readonly GanttGridRow[];
  const byId = new Map(
    rows.map((row) => [row.resourceId, row.resourcePlanning]),
  );
  return {
    resources: project.resources.map((resource) => {
      const calendar =
        project.calendars.find(({ id }) => id === resource.calendarId) ??
        project.calendars.find(({ id }) => id === project.primaryCalendarId);
      const planning = byId.get(resource.id);
      return {
        ...resource,
        calendar,
        units: planning?.capacityUnits ?? 0,
        demand: new Map(
          planning?.segments.map((segment) => [
            segment.startDate,
            segment.allocatedUnits,
          ]),
        ),
      };
    }),
    moved: new Set(
      result.conflicts
        .filter((item) => item.code === 'resource-leveling-adjustment')
        .map((item) => item.taskId),
    ).size,
    conflicts: result.conflicts.filter(
      (item) => item.code === 'resource-overallocation',
    ).length,
  };
}

export type CapacityData = ReturnType<typeof projectCapacity>;
type CapacityResource = CapacityData['resources'][number];
type Bucket = { start: ISODateString; end: ISODateString; label: string };
type Hours = { booked: number; capacity: number; overloaded: boolean };
export type CapacityCell = ReturnType<typeof cell>;

function monday(date: ISODateString) {
  return addDays(date, -((parseIsoDate(date).getUTCDay() + 6) % 7));
}

function monthOffset(date: ISODateString, offset: number) {
  let month = startOfMonth(date);
  for (let index = 0; index < Math.abs(offset); index++) {
    month =
      offset > 0
        ? addDays(endOfMonth(month), 1)
        : startOfMonth(addDays(month, -1));
  }
  return month;
}

export function shiftPeriod(
  date: ISODateString,
  scale: CapacityScale,
  direction: -1 | 1,
) {
  if (scale === 'month') return monthOffset(date, direction * 4);
  return addDays(monday(date), direction * (scale === 'day' ? 14 : 56));
}

function makeBuckets(date: ISODateString, scale: CapacityScale): Bucket[] {
  if (scale === 'month') {
    return Array.from({ length: 4 }, (_, index) => {
      const start = monthOffset(date, index);
      return {
        start,
        end: endOfMonth(start),
        label: monthLabel.format(parseIsoDate(start)),
      };
    });
  }
  const span = scale === 'day' ? 1 : 7;
  return Array.from({ length: scale === 'day' ? 14 : 8 }, (_, index) => {
    const start = addDays(monday(date), index * span);
    const end = addDays(start, span - 1);
    const label =
      scale === 'day'
        ? weekdayLabel.format(parseIsoDate(start))
        : dayLabel.formatRange(parseIsoDate(start), parseIsoDate(end));
    return { start, end, label };
  });
}

function sumHours(items: readonly Hours[]): Hours {
  return items.reduce(
    (total, item) => ({
      booked: total.booked + item.booked,
      capacity: total.capacity + item.capacity,
      overloaded: total.overloaded || item.overloaded,
    }),
    { booked: 0, capacity: 0, overloaded: false },
  );
}

function hoursFor(resource: CapacityResource, { start, end }: Bucket): Hours {
  const calendar = resource.calendar;
  const dayHours = calendar?.hoursPerDay ?? 8;
  const days = Array.from(
    { length: diffInCalendarDays(start, end) + 1 },
    (_, index) => {
      const date = addDays(start, index);
      const weekday = parseIsoDate(date).getUTCDay();
      const available =
        (calendar?.workingDays ?? [1, 2, 3, 4, 5]).includes(weekday) &&
        !calendar?.holidays?.includes(date);
      const capacity = available ? (dayHours * resource.units) / 100 : 0;
      const booked = (dayHours * (resource.demand.get(date) ?? 0)) / 100;
      return { booked, capacity, overloaded: booked > capacity };
    },
  );
  return sumHours(days);
}

function cell(hours: Hours) {
  const { booked, capacity, overloaded } = hours;
  const percent = capacity ? Math.round((booked / capacity) * 100) : 0;
  let tone = 'free';
  if (!capacity && !booked) tone = 'closed';
  else if (overloaded) tone = 'over';
  else if (booked >= capacity) tone = 'full';
  else if (booked) tone = 'part';
  return { ...hours, percent, tone };
}

export type CapacityRow = {
  id: string;
  name: string;
  role?: string;
  avatarUrl?: string;
  cells: Record<string, CapacityCell>;
  total: CapacityCell;
};

export function capacityPeriod(
  data: CapacityData,
  date: ISODateString,
  scale: CapacityScale,
  role: string,
) {
  const buckets = makeBuckets(date, scale);
  const rows: CapacityRow[] = data.resources
    .filter((resource) => !role || resource.role === role)
    .map((resource) => {
      const cells = buckets.map((bucket) => cell(hoursFor(resource, bucket)));
      return {
        id: resource.id,
        name: resource.name,
        role: resource.role,
        avatarUrl: resource.avatarUrl,
        cells: Object.fromEntries(
          buckets.map(({ start }, index) => [start, cells[index]]),
        ),
        total: cell(sumHours(cells)),
      };
    });
  const team: CapacityRow = {
    id: 'team',
    name: labels.teamTotal,
    cells: Object.fromEntries(
      buckets.map(({ start }) => [
        start,
        teamCell(rows.map((row) => row.cells[start])),
      ]),
    ),
    total: teamCell(rows.map((row) => row.total)),
  };
  return {
    buckets,
    rows,
    team,
    label: dateRange(buckets[0].start, buckets[buckets.length - 1].end),
  };
}

export function bookingLabel({ booked, capacity }: CapacityCell) {
  return capacity || booked
    ? formatMessage(labels.booking, {
        booked: decimal.format(booked),
        capacity: decimal.format(capacity),
      })
    : labels.unavailable;
}
