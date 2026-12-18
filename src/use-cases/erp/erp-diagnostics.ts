import type { GanttPlugin } from '@revolist/gantt';
import {
  ERP_ASSIGNMENTS,
  ERP_BASELINES,
  ERP_CALENDARS,
  ERP_DEPENDENCIES,
  ERP_GANTT_CONFIG,
  ERP_TASKS,
} from './erp.data';
import { type ErpConflictInput } from './erp-conflicts';

type Operation = ErpConflictInput['operations'][number];
export type ErpCockpitRow = (typeof ERP_TASKS)[number];

const workCenters = [
  { id: 'Stores', dailyHours: 16 },
  { id: 'CNC cell', dailyHours: 16, exclusive: true },
  { id: 'Supplier', dailyHours: 16 },
  { id: 'Line A', dailyHours: 16, exclusive: true },
  { id: 'Electrical', dailyHours: 16, exclusive: true },
  { id: 'Controls', dailyHours: 16 },
  { id: 'Fabrication', dailyHours: 16 },
  { id: 'Quality', dailyHours: 8, exclusive: true },
  { id: 'Test bay', dailyHours: 16, exclusive: true },
];

const pumpRouting = [
  'wo-8041-materials',
  'wo-8041-machine',
  'wo-8041-coating',
  'wo-8041-assembly',
  'wo-8041-quality',
];

const operationsPolicy: Partial<Record<string, Partial<Operation>>> = {
  'wo-8041-machine': { hoursPerDay: 14, requiredSkill: 'cnc' },
  'wo-8041-coating': {
    hoursPerDay: 8,
    material: 'CT-441',
    materialQuantity: 24,
  },
  'wo-8041-assembly': {
    hoursPerDay: 12,
    material: 'KIT-SP24',
    materialQuantity: 24,
  },
  'wo-8042-wiring': { hoursPerDay: 12, requiredSkill: 'electrical' },
  'wo-8042-firmware': { hoursPerDay: 8, requiredSkill: 'controls' },
  'wo-8042-release': { hoursPerDay: 4 },
  'delivery-pack': { gateIds: ['pump-signoff', 'cabinet-signoff'] },
  'delivery-docs': { hoursPerDay: 6 },
};

export function erpCockpitRows(
  plugin?: Pick<GanttPlugin, 'getTaskSourceRows'>,
): readonly ErpCockpitRow[] {
  const rows = plugin?.getTaskSourceRows();
  return (rows as readonly ErpCockpitRow[] | undefined) ?? ERP_TASKS;
}

export function erpDiagnosticInput(
  rows: readonly ErpCockpitRow[],
  plugin?: Pick<GanttPlugin, 'getProjectSnapshot'>,
): ErpConflictInput {
  const snapshot = plugin?.getProjectSnapshot();
  const assignments = snapshot?.assignments ?? ERP_ASSIGNMENTS;
  const dependencies = snapshot?.dependencies ?? ERP_DEPENDENCIES;
  const baseline = snapshot ? snapshot.baselines?.[0] : ERP_BASELINES[0];
  return {
    today: String(ERP_GANTT_CONFIG.statusDate),
    frozenDays: 3,
    operations: rows.flatMap((row) => {
      if (row.type === 'summary' || !row.startDate) return [];
      const stage = pumpRouting.indexOf(String(row.id));
      return [
        {
          id: String(row.id),
          sequence: stage >= 0 ? stage + 1 : undefined,
          name: row.name,
          orderNumber: row.orderNumber ?? 'Release REL-0826',
          workCenter: row.workCenter ?? 'Unassigned',
          startDate: String(row.startDate).slice(0, 10),
          endDate: String(row.endDate ?? row.startDate).slice(0, 10),
          calendarId: String(row.calendarId ?? 'erp-standard'),
          material: row.material,
          operatorIds: assignments
            .filter(({ taskId }) => taskId === row.id)
            .map(({ resourceId }) => String(resourceId)),
          ...operationsPolicy[String(row.id)],
        },
      ];
    }),
    dependencies: dependencies.flatMap((link) => {
      if (link.type !== 'finish-to-start') return [];
      return [
        {
          predecessorId: String(link.predecessorTaskId),
          successorId: String(link.successorTaskId),
          minimumWaitDays: Math.max(
            link.lagDays,
            link.predecessorTaskId === 'wo-8041-coating' &&
              link.successorTaskId === 'wo-8041-assembly'
              ? 2
              : 0,
          ),
        },
      ];
    }),
    baselines: (baseline?.tasks ?? []).map(
      ({ taskId, startDate, endDate }) => ({
        operationId: String(taskId),
        startDate: String(startDate).slice(0, 10),
        endDate: String(endDate).slice(0, 10),
      }),
    ),
    orders: [
      { orderNumber: 'WO-8041', commitmentDate: '2026-09-10' },
      { orderNumber: 'WO-8042', commitmentDate: '2026-09-18' },
      { orderNumber: 'SHIP-2638', commitmentDate: '2026-09-28' },
    ],
    calendars: (snapshot?.calendars ?? ERP_CALENDARS).map((calendar) => ({
      id: String(calendar.id),
      workingDays: [...calendar.workingDays],
      holidays: calendar.holidays?.map(String),
    })),
    workCenters,
    operators: [
      { id: 'cnc-team', skills: ['cnc'], unavailableDates: ['2026-08-21'] },
      { id: 'electrical-team', skills: ['electrical'] },
      {
        id: 'controls',
        skills: ['controls'],
        unavailableDates: ['2026-09-10'],
      },
    ],
    maintenance: [
      {
        workCenter: 'CNC cell',
        startDate: '2026-08-21',
        endDate: '2026-08-21',
        label: 'Spindle inspection',
      },
      {
        workCenter: 'Test bay',
        startDate: '2026-09-14',
        endDate: '2026-09-14',
        label: 'Test bench calibration',
      },
    ],
    gates: [
      { id: 'pump-signoff', name: 'Pump batch QA sign-off' },
      {
        id: 'cabinet-signoff',
        name: 'Cabinet acceptance',
        approvedDate: '2026-09-18',
      },
    ],
    materials: [
      { id: 'CT-441', name: 'Coating certificate', hold: true, stock: 24 },
      {
        id: 'KIT-SP24',
        name: 'Bearing and seal kits',
        stock: 18,
        receipts: [{ date: '2026-09-04', quantity: 24 }],
      },
    ],
  };
}
