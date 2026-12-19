import { toGanttFinding } from '../../../../src/use-cases/erp/erp-conflict-findings';
import { describe, expect, it } from 'vitest';
import {
  detectErpConflicts,
  ERP_CONFLICT_RULES,
  planErpSafeFixes,
  suggestErpConflictFix,
  type ErpConflictInput,
  type ErpConflictKind,
  type ErpConflictOperation,
} from '../../../../src/use-cases/erp/erp-conflicts';

const weekdayCalendar = { id: 'plant', workingDays: [1, 2, 3, 4, 5] };
const operation = (
  id: string,
  values: Partial<ErpConflictOperation> = {},
): ErpConflictOperation => ({
  id,
  name: id,
  orderNumber: 'WO-1',
  workCenter: 'CNC',
  startDate: '2026-08-03',
  endDate: '2026-08-05',
  ...values,
});
const a = operation('a');
const b = operation('b', { startDate: '2026-08-04', endDate: '2026-08-07' });
const connection = { predecessorId: 'a', successorId: 'b' };
const cases: {
  kind: ErpConflictKind;
  severity: 'blocking' | 'warning';
  operationId: string;
  input: ErpConflictInput;
}[] = [
  {
    kind: 'dependency-overlap',
    severity: 'blocking',
    operationId: 'b',
    input: { operations: [a, b], dependencies: [connection] },
  },
  {
    kind: 'minimum-wait',
    severity: 'blocking',
    operationId: 'b',
    input: {
      operations: [a, { ...b, startDate: '2026-08-05' }],
      dependencies: [{ ...connection, minimumWaitDays: 2 }],
    },
  },
  {
    kind: 'out-of-sequence',
    severity: 'blocking',
    operationId: 'b',
    input: {
      operations: [
        { ...a, sequence: 1 },
        { ...b, sequence: 2 },
      ],
    },
  },
  {
    kind: 'baseline-slip',
    severity: 'warning',
    operationId: 'a',
    input: {
      operations: [a],
      baselines: [
        { operationId: 'a', startDate: '2026-08-03', endDate: '2026-08-04' },
      ],
    },
  },
  {
    kind: 'late-commitment',
    severity: 'warning',
    operationId: 'b',
    input: {
      operations: [a, b],
      orders: [{ orderNumber: 'WO-1', commitmentDate: '2026-08-06' }],
    },
  },
  {
    kind: 'frozen-window',
    severity: 'warning',
    operationId: 'a',
    input: {
      operations: [a],
      today: '2026-08-03',
      frozenDays: 2,
      baselines: [
        { operationId: 'a', startDate: '2026-08-04', endDate: '2026-08-06' },
      ],
    },
  },
  {
    kind: 'work-center-overlap',
    severity: 'blocking',
    operationId: 'b',
    input: {
      operations: [a, b],
      workCenters: [{ id: 'CNC', exclusive: true }],
    },
  },
  {
    kind: 'capacity-overload',
    severity: 'blocking',
    operationId: 'a',
    input: {
      operations: [
        { ...a, hoursPerDay: 9 },
        { ...b, hoursPerDay: 8 },
      ],
      workCenters: [{ id: 'CNC', dailyHours: 16 }],
    },
  },
  {
    kind: 'missing-skill',
    severity: 'blocking',
    operationId: 'a',
    input: {
      operations: [{ ...a, requiredSkill: 'CNC', operatorIds: ['op'] }],
      operators: [
        { id: 'op', skills: ['CNC'], unavailableDates: ['2026-08-05'] },
      ],
    },
  },
  {
    kind: 'non-working-day',
    severity: 'blocking',
    operationId: 'a',
    input: {
      operations: [{ ...a, endDate: '2026-08-09', calendarId: 'plant' }],
      calendars: [weekdayCalendar],
    },
  },
  {
    kind: 'maintenance-overlap',
    severity: 'blocking',
    operationId: 'a',
    input: {
      operations: [a],
      maintenance: [
        {
          workCenter: 'CNC',
          startDate: '2026-08-05',
          endDate: '2026-08-05',
          label: 'planned service',
        },
      ],
    },
  },
  {
    kind: 'gate-signoff',
    severity: 'blocking',
    operationId: 'a',
    input: {
      operations: [{ ...a, gateIds: ['quality'] }],
      gates: [{ id: 'quality', name: 'Quality', approvedDate: '2026-08-05' }],
    },
  },
  {
    kind: 'supplier-hold',
    severity: 'blocking',
    operationId: 'a',
    input: {
      operations: [{ ...a, material: 'M1' }],
      materials: [{ id: 'M1', name: 'M1', hold: true }],
    },
  },
  {
    kind: 'upstream-hold',
    severity: 'blocking',
    operationId: 'b',
    input: {
      operations: [{ ...a, material: 'M1' }, b],
      dependencies: [connection],
      materials: [{ id: 'M1', name: 'M1', hold: true }],
    },
  },
  {
    kind: 'material-shortage',
    severity: 'blocking',
    operationId: 'b',
    input: {
      operations: [
        { ...a, material: 'M1', materialQuantity: 6 },
        { ...b, material: 'M1', materialQuantity: 6 },
      ],
      materials: [
        {
          id: 'M1',
          name: 'M1',
          stock: 10,
          receipts: [{ date: '2026-08-05', quantity: 5 }],
        },
      ],
    },
  },
];

describe('ERP live conflict rules', () => {
  it.each(cases)(
    'detects $kind for $operationId',
    ({ kind, severity, operationId, input }) => {
      const issues = detectErpConflicts(input);
      expect(issues).toContainEqual(
        expect.objectContaining({
          kind,
          severity,
          operationId,
          orderNumber: 'WO-1',
        }),
      );
      const conflict = issues.find(
        (issue) => issue.kind === kind && issue.operationId === operationId,
      )!;
      expect(toGanttFinding(conflict, (text) => text)).toMatchObject({
        id: conflict.id,
        taskId: operationId,
        severity,
        title: conflict.title,
        detail: conflict.detail,
      });
      expect(detectErpConflicts(input)).toEqual(issues);
    },
  );

  it('covers the full reference taxonomy', () => {
    expect(cases.map(({ kind }) => kind)).toEqual(
      ERP_CONFLICT_RULES.map(({ kind }) => kind),
    );
    expect(new Set(cases.map(({ kind }) => kind)).size).toBe(15);
  });

  it('clears findings using changed schedule and asynchronously received stock', () => {
    const operations = [
      { ...a, material: 'M1', materialQuantity: 6 },
      { ...b, material: 'M1', materialQuantity: 6 },
    ];
    const input: ErpConflictInput = {
      operations,
      dependencies: [{ ...connection, minimumWaitDays: 2 }],
      materials: [
        {
          id: 'M1',
          name: 'M1',
          stock: 10,
          receipts: [{ date: '2026-08-06', quantity: 2 }],
        },
      ],
    };
    expect(detectErpConflicts(input).map(({ kind }) => kind)).toEqual([
      'dependency-overlap',
      'minimum-wait',
      'material-shortage',
    ]);
    expect(
      detectErpConflicts({
        ...input,
        operations: [
          operations[0],
          { ...operations[1], startDate: '2026-08-07', endDate: '2026-08-10' },
        ],
      }),
    ).toEqual([]);
  });

  it('does not book ordinary working-day operations on weekends in the middle of a range', () => {
    const data: ErpConflictInput = {
      operations: [
        {
          ...a,
          startDate: '2026-08-07',
          endDate: '2026-08-10',
          calendarId: 'plant',
        },
      ],
      calendars: [weekdayCalendar],
      maintenance: [
        { workCenter: 'CNC', startDate: '2026-08-08', endDate: '2026-08-09' },
      ],
    };
    expect(detectErpConflicts(data)).toEqual([]);
    expect(
      detectErpConflicts({
        ...data,
        operations: [{ ...data.operations[0], calendarMode: 'continuous' }],
      }).map(({ kind }) => kind),
    ).toEqual(['non-working-day', 'maintenance-overlap']);
  });

  it('carries upstream holds through multiple predecessors and stops at hold release', () => {
    const input: ErpConflictInput = {
      operations: [
        { ...a, material: 'M1' },
        b,
        operation('c', { startDate: '2026-08-10', endDate: '2026-08-12' }),
      ],
      dependencies: [connection, { predecessorId: 'b', successorId: 'c' }],
      materials: [
        { id: 'M1', name: 'M1', hold: true, holdUntil: '2026-08-10' },
      ],
    };
    expect(
      detectErpConflicts(input)
        .filter(({ category }) => category === 'materials')
        .map(({ kind, operationId }) => [kind, operationId]),
    ).toEqual([
      ['supplier-hold', 'a'],
      ['upstream-hold', 'b'],
    ]);
    expect(
      detectErpConflicts({
        ...input,
        materials: [{ ...input.materials![0], holdUntil: undefined }],
      }).some(
        ({ kind, operationId }) =>
          kind === 'upstream-hold' && operationId === 'c',
      ),
    ).toBe(true);
  });
});

describe('ERP safe fixes', () => {
  it('moves a successor after its actual predecessor and preserves working-day duration', () => {
    const input: ErpConflictInput = {
      operations: [
        operation('a', { endDate: '2026-08-07', calendarId: 'plant' }),
        operation('b', {
          startDate: '2026-08-06',
          endDate: '2026-08-10',
          calendarId: 'plant',
        }),
      ],
      calendars: [weekdayCalendar],
      dependencies: [connection],
    };
    const [conflict] = detectErpConflicts(input);
    expect(suggestErpConflictFix(input, conflict.id)).toEqual({
      conflictId: conflict.id,
      operationId: 'b',
      startDate: '2026-08-07',
      endDate: '2026-08-11',
    });
  });

  it('rejects a move that would add a customer commitment warning', () => {
    const input: ErpConflictInput = {
      operations: [a, b],
      dependencies: [connection],
      orders: [{ orderNumber: 'WO-1', commitmentDate: '2026-08-07' }],
    };
    const [conflict] = detectErpConflicts(input);
    expect(suggestErpConflictFix(input, conflict.id)).toBeUndefined();
    expect(planErpSafeFixes(input)).toEqual([]);
  });

  it('plans the batch on the revised dates so individually safe fixes stay compatible', () => {
    const input: ErpConflictInput = {
      operations: [
        a,
        b,
        operation('c', { startDate: '2026-08-04', endDate: '2026-08-08' }),
      ],
      maintenance: [
        { workCenter: 'CNC', startDate: '2026-08-04', endDate: '2026-08-04' },
      ],
      workCenters: [{ id: 'CNC', exclusive: true }],
    };
    const fixes = new Map(
      planErpSafeFixes(input).map((fix) => [fix.operationId, fix]),
    );
    expect(fixes.size).toBeGreaterThan(0);
    const revised = {
      ...input,
      operations: input.operations.map((entry) => {
        const fix = fixes.get(entry.id);
        return fix
          ? { ...entry, startDate: fix.startDate, endDate: fix.endDate }
          : entry;
      }),
    };
    const issueIds = new Set(detectErpConflicts(input).map(({ id }) => id));
    expect(
      detectErpConflicts(revised).every(({ id }) => issueIds.has(id)),
    ).toBe(true);
  });
});
