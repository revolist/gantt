import { describe, expect, it } from 'vitest';
import {
  PROFESSIONAL_SERVICES_ASSIGNMENTS as assignments,
  PROFESSIONAL_SERVICES_BASELINES as baselines,
  PROFESSIONAL_SERVICES_CALENDARS as calendars,
  PROFESSIONAL_SERVICES_DEPENDENCIES as dependencies,
  PROFESSIONAL_SERVICES_RESOURCES as resources,
  PROFESSIONAL_SERVICES_TASK_IDS as ids,
  PROFESSIONAL_SERVICES_TASKS as tasks,
} from '../../../../src/use-cases/professional-services/professional-services.data';
import {
  capacityDetails,
  createCapacity,
  firstSelection,
} from '../../../../src/use-cases/professional-services/professional-services.capacity';

describe('client delivery plan fixture', () => {
  it('connects each of the 18 authored tasks, nine dependencies and approved phase baselines', () => {
    expect(tasks.map(({ id }) => id)).toEqual(ids);
    expect(new Set(ids).size).toBe(18);
    expect(dependencies).toHaveLength(9);
    const taskIds = new Set<string>(ids);
    const resourceIds = new Set(resources.map(({ id }) => id));
    for (const task of tasks) {
      if (task.parentId) expect(taskIds.has(task.parentId)).toBe(true);
      expect(task.calendarId).toBe(calendars[0].id);
    }
    for (const link of dependencies) {
      expect(taskIds.has(link.predecessorTaskId)).toBe(true);
      expect(taskIds.has(link.successorTaskId)).toBe(true);
    }
    for (const assignment of assignments) {
      expect(taskIds.has(assignment.taskId)).toBe(true);
      expect(resourceIds.has(assignment.resourceId)).toBe(true);
    }
    expect(baselines[0].tasks.map(({ taskId }) => taskId)).toEqual(
      tasks.filter(({ type }) => type !== 'milestone').map(({ id }) => id),
    );
  });

  it('calculates the three overbooked days and the two contributing assignments', () => {
    const capacity = createCapacity();
    expect(capacity).toHaveLength(9);
    const amelia = capacity.find(({ id }) => id === 'amelia')!;
    expect(amelia.cells).toHaveLength(30);
    expect(amelia.peak).toBe(150);
    expect(
      amelia.cells.filter(({ load }) => load > 100).map(({ date }) => date),
    ).toEqual(['2026-09-16', '2026-09-17', '2026-09-18']);
    expect(capacityDetails(capacity, firstSelection)).toMatchObject({
      name: 'Amelia Grant · Wed 16 Sep',
      total: '150% booked · 12 h of 8 h · 4 h over',
      items: [
        { client: 'Meridian Bank', load: 50, dates: '9 Sep – 18 Sep' },
        { client: 'Orion Foods', load: 100, dates: '16 Sep – 22 Sep' },
      ],
    });
  });

  it('reflects assignment changes and provides a free consultant breakdown', () => {
    const edited = assignments.filter(
      ({ responsibility }) => responsibility !== 'Solution assurance',
    );
    const capacity = createCapacity(tasks, edited);
    expect(capacityDetails(capacity, firstSelection)).toMatchObject({
      total: '100% booked · 8 h of 8 h',
      overloaded: false,
      items: [{ client: 'Orion Foods', load: 100 }],
    });
    expect(
      capacityDetails(capacity, { person: 'noah', date: firstSelection.date }),
    ).toMatchObject({
      total: '0% booked · 0 h of 8 h',
      items: [],
    });
  });
});
