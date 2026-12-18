import { describe, expect, it } from 'vitest';
import {
  ERP_ASSIGNMENTS,
  ERP_BASELINES,
  ERP_CALENDARS,
  ERP_DEPENDENCIES,
  ERP_INDUSTRY_DEFINITION,
  ERP_RESOURCES,
  ERP_TASK_IDS,
  ERP_TASKS,
} from '../../../../src/use-cases/erp/erp.data';
import {
  detectErpConflicts,
  planErpSafeFixes,
} from '../../../../src/use-cases/erp/erp-conflicts';
import {
  erpCockpitRows,
  erpDiagnosticInput,
} from '../../../../src/use-cases/erp/erp-diagnostics';

describe('ERP industry Gantt fixture', () => {
  it('keeps stable, unique production task ids and required business fields', () => {
    expect(ERP_TASKS.map(({ id }) => id)).toEqual(ERP_TASK_IDS);
    expect(new Set(ERP_TASK_IDS).size).toBe(ERP_TASK_IDS.length);
    expect(ERP_TASKS).toHaveLength(19);
    for (const task of ERP_TASKS) {
      expect(task).toEqual(
        expect.objectContaining({
          orderNumber: expect.any(String),
          customer: expect.any(String),
          site: expect.any(String),
          workCenter: expect.any(String),
          statusLabel: expect.any(String),
          startDate: expect.stringMatching(/^2026-/),
        }),
      );
    }
    expect(ERP_TASKS.some(({ type }) => type === 'milestone')).toBe(true);
    expect(
      ERP_TASKS.some(
        ({ workflowStatus, risk }) =>
          workflowStatus === 'blocked' && Boolean(risk),
      ),
    ).toBe(true);
  });

  it('keeps hierarchy, dependency, calendar, resource, assignment, and baseline references valid', () => {
    const tasks = new Set<string>(ERP_TASK_IDS);
    const calendars = new Set(ERP_CALENDARS.map(({ id }) => id));
    const resources = new Set(ERP_RESOURCES.map(({ id }) => id));
    for (const task of ERP_TASKS) {
      if (task.parentId) expect(tasks.has(task.parentId)).toBe(true);
      expect(calendars.has(task.calendarId!)).toBe(true);
    }
    for (const dependency of ERP_DEPENDENCIES) {
      expect(tasks.has(dependency.predecessorTaskId)).toBe(true);
      expect(tasks.has(dependency.successorTaskId)).toBe(true);
    }
    for (const assignment of ERP_ASSIGNMENTS) {
      expect(tasks.has(assignment.taskId)).toBe(true);
      expect(resources.has(assignment.resourceId)).toBe(true);
    }
    expect(new Set(ERP_BASELINES[0].tasks.map(({ taskId }) => taskId))).toEqual(
      tasks,
    );
    expect(ERP_INDUSTRY_DEFINITION.gantt.visuals).toMatchObject({
      showDependencies: true,
      baselineId: 'erp-approved',
      showCriticalPath: true,
    });
  });

  it('presents ERP as a production cockpit with operational metrics', () => {
    expect(ERP_INDUSTRY_DEFINITION).toMatchObject({
      title: 'Production cockpit',
      scheduleLabel: 'Work-center plan · Release REL-0826',
      riskLegendLabel: 'Supplier hold',
      grid: {
        theme: 'adaptiveCompact',
        rowSize: 30,
        rowHeaders: true,
        cellBorders: true,
      },
      metrics: [
        { label: 'Open WOs', value: '2' },
        { label: 'Plan attainment', value: '93%', tone: 'positive' },
        { label: 'Material holds', value: '1', tone: 'danger' },
        { label: 'OTIF commit', value: '30 Sep', tone: 'warning' },
      ],
    });
  });

  it('keeps full work-order references and compact state pills inside the table width', () => {
    expect(ERP_INDUSTRY_DEFINITION.columns.map(({ size }) => size)).toEqual([
      103, 184, 87,
    ]);
    expect(
      ERP_INDUSTRY_DEFINITION.columns.reduce(
        (total, { size = 0 }) => total + size,
        0,
      ),
    ).toBe(374);
    expect(ERP_INDUSTRY_DEFINITION.columns[0].cellTemplate).toBeTypeOf(
      'function',
    );
    expect(ERP_INDUSTRY_DEFINITION.columns[2].cellTemplate).toBeTypeOf(
      'function',
    );
  });
});

describe('ERP diagnostic fixture', () => {
  it('uses the live task source even after all rows are removed', () => {
    expect(erpCockpitRows({ getTaskSourceRows: () => [] })).toEqual([]);
    expect(erpCockpitRows()).toBe(ERP_TASKS);
  });

  it('keeps the coating dwell floor and respects a larger authored dependency lag', () => {
    const dependency = ERP_DEPENDENCIES.find(
      ({ successorTaskId }) => successorTaskId === 'wo-8041-assembly',
    )!;
    const input = (lagDays: number) =>
      erpDiagnosticInput(ERP_TASKS, {
        getProjectSnapshot: () => ({
          id: 'release',
          name: 'Release',
          version: '1.0.0',
          currency: 'EUR',
          timeZone: 'Europe/Lisbon',
          primaryCalendarId: ERP_CALENDARS[0].id,
          updatedAt: '2026-08-26T08:42:00Z',
          tasks: [],
          dependencies: [{ ...dependency, lagDays }],
          resources: ERP_RESOURCES,
          assignments: ERP_ASSIGNMENTS,
          calendars: ERP_CALENDARS,
          baselines: ERP_BASELINES,
        }),
      });
    expect(input(1).dependencies?.[0].minimumWaitDays).toBe(2);
    expect(input(5).dependencies?.[0].minimumWaitDays).toBe(5);
  });

  it('reports an actionable capacity overload when two Quality operations use the same day', () => {
    const updated = ERP_TASKS.map((row) =>
      row.id === 'delivery-docs'
        ? { ...row, startDate: '2026-09-18' as const }
        : row,
    );
    const before = detectErpConflicts(erpDiagnosticInput(ERP_TASKS));
    const after = detectErpConflicts(erpDiagnosticInput(updated));
    expect(before.some(({ kind }) => kind === 'capacity-overload')).toBe(false);
    expect(after).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'capacity-overload',
          severity: 'blocking',
          operationId: 'wo-8042-release',
          relatedOperationIds: ['delivery-docs'],
          magnitude: 2,
        }),
      ]),
    );
  });

  it('offers a schedule-safe move after the test bench calibration', () => {
    expect(planErpSafeFixes(erpDiagnosticInput(ERP_TASKS))).toEqual([
      expect.objectContaining({
        operationId: 'wo-8042-fat',
        startDate: '2026-09-15',
        endDate: '2026-09-17',
      }),
    ]);
  });
});
