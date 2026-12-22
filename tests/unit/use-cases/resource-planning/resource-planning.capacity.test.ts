import { describe, expect, it } from 'vitest';
import {
  capacityPeriod,
  createInitialProject,
  initialDate,
  projectCapacity,
  shiftPeriod,
} from '../../../../src/use-cases/resource-planning/resource-planning.capacity';

import {
  formatMessage,
  resourcePlanningLocale,
} from '../../../../src/use-cases/resource-planning/resource-planning.locale';

describe('Pace capacity heatmap', () => {
  const project = createInitialProject();
  const data = projectCapacity(project, false);

  it('uses the working calendar and keeps free, non-working, and over-capacity cells distinct', () => {
    const period = capacityPeriod(data, initialDate, 'day', '');
    expect(period.buckets).toHaveLength(14);
    const lab = period.rows.find((row) => row.id === 'test-lab-a')!;
    const designer = period.rows.find(
      (row) => row.id === 'solution-architect',
    )!;
    const service = period.rows.find((row) => row.id === 'service-lead')!;
    expect(lab.cells['2026-10-05'].capacity).toBe(8);
    expect(designer.cells['2026-10-05']).toMatchObject({
      capacity: 0,
      tone: 'closed',
    });
    expect(service.cells['2026-09-28'].capacity).toBe(4.5);
    expect(service.cells['2026-10-02'].capacity).toBe(0);
    expect([
      ...data.resources.find(({ id }) => id === lab.id)!.demand.values(),
    ]).toContain(175);
  });

  it('aggregates booked and available hours across selected roles and periods', () => {
    const period = capacityPeriod(
      data,
      initialDate,
      'week',
      'Shared validation facility',
    );
    expect(period.rows.map(({ id }) => id)).toEqual(['test-lab-a']);
    expect(period.buckets).toHaveLength(8);
    expect(period.team.total).toMatchObject({
      booked: period.rows[0].total.booked,
      capacity: period.rows[0].total.capacity,
    });
    expect(period.rows[0].cells[initialDate].capacity).toBe(40);
    expect(
      capacityPeriod(data, initialDate, 'month', '').buckets[0],
    ).toMatchObject({
      start: '2026-09-01',
      end: '2026-09-30',
    });
    expect(shiftPeriod(initialDate, 'day', 1)).toBe('2026-10-12');
    expect(shiftPeriod(initialDate, 'month', -1)).toBe('2026-05-01');
  });

  it('applies native leveling to eligible tasks while preserving the original plan', () => {
    const leveled = projectCapacity(project, true);
    expect(leveled.moved).toBeGreaterThan(0);
    expect(leveled.conflicts).toBeLessThan(data.conflicts);
    expect(projectCapacity(project, false)).toEqual(data);
  });

  it('uses the host language for tool labels and interpolates booking hours', () => {
    const { labels, locale } = resourcePlanningLocale('pt-PT');
    expect(locale).toBe('pt-PT');
    expect(labels.resources).toBe('Recursos');
    expect(formatMessage(labels.booking, { booked: '14', capacity: '8' })).toBe(
      '14 h reservadas de 8 h disponíveis',
    );
  });
});
