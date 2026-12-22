import type { LegendItem } from '@revolist/ui/legend';
import { addDays, parseIsoDate, type ISODateString } from '@revolist/ui/dates';
import type { AssignmentEntity } from '@revolist/gantt';
import {
  PROFESSIONAL_SERVICES_ASSIGNMENTS as assignments,
  PROFESSIONAL_SERVICES_CALENDARS as calendars,
  PROFESSIONAL_SERVICES_RESOURCES as resources,
  PROFESSIONAL_SERVICES_TASKS as tasks,
  REPORT_DATE,
  type DeliveryTask,
} from './professional-services.data';
import { consultantPortraits } from './professional-services.portraits';
import {
  clientTone,
  dayLabel,
  getGantt,
} from './professional-services.schedule';

export const resourceSubtitle =
  'Who is booked, day by day · 9 consultants · 8 h working day';
export const resourceRange = '31 Aug – 9 Oct 2026';
export const resourceLegend: readonly LegendItem[] = [
  { id: 'free', label: 'Free', color: 'var(--helio-line)', marker: 'outline' },
  { id: 'part', label: 'Partly booked', color: 'var(--helio-part)' },
  { id: 'full', label: 'Fully booked', color: 'var(--helio-full)' },
  { id: 'over', label: 'Over capacity', color: 'var(--helio-over)' },
];

export const firstSelection = { person: 'amelia', date: '2026-09-16' } as const;
export type ResourceSelection = { person: string; date: ISODateString };

const firstDay = '2026-08-31';
const calendar = calendars[0];
export const capacityWeeks = Array.from({ length: 6 }, (_, weekIndex) => {
  const monday = addDays(firstDay, weekIndex * 7);
  return {
    label: `Week of ${dayLabel(monday)}`,
    days: Array.from({ length: 5 }, (_, dayIndex) => {
      const date = addDays(monday, dayIndex);
      return {
        date,
        weekday: dayLabel(date, { weekday: 'narrow' }),
        number: parseIsoDate(date).getUTCDate(),
        today: date === REPORT_DATE,
      };
    }),
  };
});
export const capacityDays = capacityWeeks.flatMap(({ days }) => days);

function capacityTone(load: number) {
  if (load > 100) return 'over';
  if (load === 100) return 'full';
  return load ? 'part' : 'free';
}

export function createCapacity(
  taskRows: readonly DeliveryTask[] = tasks,
  bookings: readonly AssignmentEntity[] = assignments,
) {
  const taskById = new Map(taskRows.map((task) => [task.id, task]));
  return resources.map((person) => {
    const scheduled = bookings.filter(
      (assignment) => assignment.resourceId === person.id,
    );
    const cells = capacityDays.map((day) => {
      const items = scheduled.flatMap((assignment) => {
        const task = taskById.get(assignment.taskId);
        if (
          !task ||
          !task.startDate ||
          !task.endDate ||
          day.date < task.startDate ||
          day.date > task.endDate
        )
          return [];
        return [
          {
            id: assignment.id,
            task: task.name,
            role: assignment.responsibility,
            client: task.clientName,
            tone: clientTone(task.clientName),
            dates: `${dayLabel(task.startDate)} – ${dayLabel(task.endDate)}`,
            load: Math.round(
              assignment.allocationUnits > 1
                ? assignment.allocationUnits
                : 100 * assignment.allocationUnits,
            ),
          },
        ];
      });
      const load = items.reduce((total, item) => total + item.load, 0);
      return {
        ...day,
        items,
        load,
        label: `${person.name}, ${dayLabel(day.date)}, ${load}% booked`,
        tone: capacityTone(load),
      };
    });
    return {
      ...person,
      portrait: consultantPortraits[person.name],
      peak: Math.max(...cells.map(({ load }) => load)),
      cells,
    };
  });
}
export type Capacity = ReturnType<typeof createCapacity>;

export async function readCapacity(
  grid: HTMLRevoGridElement | null | undefined,
) {
  const gantt = await getGantt(grid);
  if (!gantt || !grid) return createCapacity();

  const scheduled = new Map(
    gantt.getScheduledTasks().map((task) => [task.id, task]),
  );
  const source = (await grid.getSource()) as DeliveryTask[];
  const byId = new Map(source.map((task) => [task.id, task]));
  const rows = tasks
    .filter((task) => scheduled.has(task.id))
    .map((task) => {
      const dates = scheduled.get(task.id)!;
      return {
        ...task,
        ...byId.get(task.id),
        // Delivery leads staff an engagement's planned window even when
        // the scheduled dates of its visible work packages are narrower.
        startDate: task.type === 'summary' ? task.startDate : dates.startDate,
        endDate: task.type === 'summary' ? task.endDate : dates.endDate,
      };
    });
  return createCapacity(rows, grid.ganttAssignments ?? assignments);
}

export function capacityDetails(
  capacity: Capacity,
  selected: ResourceSelection,
) {
  const person = capacity.find(({ id }) => id === selected.person)!;
  const cell = person.cells.find(({ date }) => date === selected.date)!;
  const hours = calendar.hoursPerDay ?? 8;
  const booked = (cell.load * hours) / 100;
  const over = booked > hours ? ` · ${booked - hours} h over` : '';
  return {
    portrait: person.portrait,
    name: `${person.name} · ${dayLabel(cell.date, { weekday: 'short', day: 'numeric', month: 'short' })}`,
    total: `${cell.load}% booked · ${booked} h of ${hours} h${over}`,
    overloaded: cell.load > 100,
    items: cell.items,
  };
}
