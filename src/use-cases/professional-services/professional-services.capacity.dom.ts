import {
  capacityDetails,
  type Capacity,
  type ResourceSelection,
} from './professional-services.capacity';
import {
  bookingGridRendered,
  capacityColumns,
  focusBooking,
  focusedBooking,
} from './professional-services.capacity-grid';

export function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createBreakdown(details: ReturnType<typeof capacityDetails>) {
  const summary = node('div', 'helio-selected');
  const name = node('strong', '', details.name);
  const avatar = node('img', 'helio-avatar');
  avatar.src = details.portrait;
  avatar.alt = '';
  name.prepend(avatar);
  summary.append(
    node('span', '', 'Selected day'),
    name,
    node('span', details.overloaded ? 'helio-status--risk' : '', details.total),
  );
  const assignments = node('div', 'helio-assignments');
  if (!details.items.length) {
    assignments.append(
      node('p', '', 'No assignments on this day. Free for new work.'),
    );
  }
  for (const item of details.items) {
    const assignment = node('div', 'helio-assignment');
    const dot = node('i', 'helio-dot');
    dot.dataset.tone = item.tone;
    const task = node('span', '', item.task);
    task.append(node('span', 'helio-secondary', ` · ${item.role}`));
    assignment.append(
      dot,
      task,
      node('span', 'helio-secondary', item.client),
      node('span', 'helio-secondary', item.dates),
      node('span', '', `${item.load}%`),
    );
    assignments.append(assignment);
  }
  return [summary, assignments];
}

export function createResourcePanel(
  capacity: Capacity,
  chosen: ResourceSelection,
  onSelect: (selection: ResourceSelection) => void,
) {
  const panel = node('div', 'helio-resources');
  panel.setAttribute('aria-label', 'Resource planning');
  const grid = node('revo-grid', 'helio-capacity-grid cell-border');
  grid.setAttribute('aria-label', 'Daily consultant bookings');
  grid.columns = capacityColumns;
  grid.source = capacity;
  grid.rowSize = 45;
  grid.readonly = true;
  grid.hideAttribution = true;
  grid.stretch = 'all';

  const breakdown = node('div', 'helio-breakdown');
  breakdown.setAttribute('aria-live', 'polite');
  function render(selection: ResourceSelection) {
    breakdown.replaceChildren(
      ...createBreakdown(capacityDetails(capacity, selection)),
    );
  }
  function select(selection: ResourceSelection) {
    render(selection);
    void focusBooking(grid, capacity, selection);
  }
  grid.addEventListener('aftergridrender', bookingGridRendered);
  grid.addEventListener('afterfocus', ({ detail }) => {
    const selection = focusedBooking(detail);
    if (!selection) return;

    render(selection);
    onSelect(selection);
  });
  select(chosen);
  panel.append(grid, breakdown);
  return { panel, select, grid };
}
