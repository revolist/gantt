import type {
  ColumnData,
  ColumnRegular,
  FocusAfterRenderEvent,
} from '@revolist/revogrid';
import {
  capacityDays,
  capacityWeeks,
  type Capacity,
  type ResourceSelection,
} from './professional-services.capacity';

type HeatmapDay = (typeof capacityDays)[number];
type HeatmapPerson = Capacity[number];
const dayIndex = new Map(capacityDays.map(({ date }, index) => [date, index]));

function dateColumn(day: HeatmapDay): ColumnRegular {
  const index = dayIndex.get(day.date)!;
  const edge = index % 5 === 4;
  return {
    prop: day.date,
    name: day.date,
    size: 36,
    columnProperties: () => ({ class: edge ? 'helio-week-divider' : '' }),
    columnTemplate: (h) =>
      h(
        'span',
        {
          class: day.today
            ? 'helio-day-heading helio-day-heading--today'
            : 'helio-day-heading',
        },
        [h('span', {}, day.weekday), h('span', {}, String(day.number))],
      ),
    cellProperties: ({ model }) => {
      const cell = (model as HeatmapPerson).cells[index];
      return {
        class: {
          'helio-day-cell': true,
          'helio-week-divider': edge,
          'helio-cell-today': cell.today,
          [`helio-load--${cell.tone}`]: true,
        },
        'aria-label': cell.label,
      };
    },
    cellTemplate: (h, { model }) => {
      const cell = (model as HeatmapPerson).cells[index];
      return h(
        'span',
        { class: 'helio-booking-value', 'aria-hidden': 'true' },
        cell.load ? String(cell.load) : '',
      );
    },
  };
}

export const capacityColumns: ColumnData = [
  {
    prop: 'name',
    name: 'Consultant',
    size: 232,
    pin: 'colPinStart',
    cellTemplate: (h, { model }) =>
      h('div', { class: 'helio-person' }, [
        h('img', { class: 'helio-avatar', src: model.portrait, alt: '' }),
        h('span', {}, [model.name, h('small', {}, model.role)]),
      ]),
  },
  ...capacityWeeks.map((week) => ({
    name: week.label,
    children: week.days.map(dateColumn),
  })),
  {
    prop: 'peak',
    name: 'Peak',
    cellProperties: () => ({ class: 'helio-peak-cell' }),
    size: 72,
    cellTemplate: (h, { model }) =>
      h(
        'span',
        {
          class: model.peak > 100 ? 'helio-status--risk' : 'helio-secondary',
        },
        `${model.peak}%`,
      ),
  },
];

export function focusedBooking({
  model,
  column,
}: FocusAfterRenderEvent): ResourceSelection | undefined {
  const day = capacityDays.find(({ date }) => date === column?.prop);
  if (!day || !model) return;

  return { person: model.id, date: day.date };
}

export async function focusBooking(
  grid: HTMLRevoGridElement | undefined | null,
  capacity: Capacity,
  selection: ResourceSelection,
) {
  if (!grid) return;
  await grid.componentOnReady();
  if (!grid.isConnected) return;

  const x = dayIndex.get(selection.date);
  const y = capacity.findIndex(({ id }) => id === selection.person);
  if (x === undefined || y < 0) return;

  const focus = await grid.getFocused();
  if (
    focus?.model?.id === selection.person &&
    focus.column?.prop === selection.date
  )
    return;

  await grid.setCellsFocus({ x, y }, { x, y });
}
