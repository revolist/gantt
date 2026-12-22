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

interface BookingFocusState {
  rendered: boolean;
  applying: boolean;
  pending?: { capacity: Capacity; selection: ResourceSelection };
}

const focusStates = new WeakMap<HTMLRevoGridElement, BookingFocusState>();

function bookingFocusState(grid: HTMLRevoGridElement): BookingFocusState {
  let state = focusStates.get(grid);
  if (!state) {
    state = { rendered: false, applying: false };
    focusStates.set(grid, state);
  }
  return state;
}

// Grid initialization precedes creation of its viewport. Only the first
// public render event can release a deferred focus request.
export async function bookingGridRendered(event: Event) {
  const grid = event.target as HTMLRevoGridElement | null;
  if (!grid) return;
  const state = bookingFocusState(grid);
  if (state.rendered) return;
  state.rendered = true;
  await applyBookingFocus(grid, state);
}

export async function focusBooking(
  grid: HTMLRevoGridElement | undefined | null,
  capacity: Capacity,
  selection: ResourceSelection,
) {
  if (!grid) return;
  const state = bookingFocusState(grid);
  state.pending = { capacity, selection };
  await applyBookingFocus(grid, state);
}

async function applyBookingFocus(
  grid: HTMLRevoGridElement,
  state: BookingFocusState,
) {
  if (!state.rendered || state.applying) return;
  state.applying = true;
  try {
    while (state.pending && grid.isConnected) {
      const { capacity, selection } = state.pending;
      state.pending = undefined;
      const x = dayIndex.get(selection.date);
      const y = capacity.findIndex(({ id }) => id === selection.person);
      if (x === undefined || y < 0) continue;

      const focus = await grid.getFocused();
      // A newer selection may have arrived while reading the focus.
      if (state.pending || !grid.isConnected) continue;
      if (
        focus?.model?.id === selection.person &&
        focus.column?.prop === selection.date
      )
        continue;

      await grid.setCellsFocus({ x, y }, { x, y });
    }
  } finally {
    state.applying = false;
  }
}
