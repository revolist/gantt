import {
  addDays,
  diffInCalendarDays,
  parseIsoDate,
  type ISODateString,
} from '@revolist/ui/dates';
import type {
  AssignmentEntity,
  BaselineSnapshot,
  CalendarEntity,
  DependencyEntity,
  GanttTaskSourceRow,
  ResourceEntity,
} from '@revolist/gantt';

export type DeliveryTask = GanttTaskSourceRow & {
  owner: string;
  clientName: string;
  statusLabel: string;
  endDate: ISODateString;
};

export const CALENDAR_ID = 'psa-client-delivery';
export const REPORT_DATE = '2026-09-08';
const task = (
  row: GanttTaskSourceRow &
    Pick<DeliveryTask, 'statusLabel' | 'endDate'> &
    Partial<Pick<DeliveryTask, 'clientName' | 'owner'>>,
): DeliveryTask => ({
  ...row,
  clientName: row.clientName ?? 'Portfolio',
  owner: row.owner ?? 'Elena Rossi',
  calendarId: CALENDAR_ID,
  taskMode: 'manual',
  deliveryRowClass: row.id === 'orion-uat-readiness' ? 'helio-risk-row' : '',
});

export const PROFESSIONAL_SERVICES_TASK_IDS = [
  'psa-portfolio',
  'orion',
  'orion-discovery',
  'orion-design',
  'orion-build',
  'orion-uat-readiness',
  'orion-uat',
  'orion-go-live',
  'meridian',
  'meridian-discovery',
  'meridian-design',
  'meridian-build',
  'meridian-review',
  'meridian-launch',
  'governance',
  'governance-steerco',
  'governance-commercial',
  'governance-capacity',
] as const;

export const PROFESSIONAL_SERVICES_TASKS: DeliveryTask[] = [
  task({
    id: 'psa-portfolio',
    parentId: null,
    type: 'summary',
    name: 'Client delivery portfolio · Q3',
    statusLabel: 'At risk',
    workflowStatus: 'blocked',
    startDate: '2026-08-10',
    endDate: '2026-10-23',
    percentDone: 43,
  }),
  task({
    id: 'orion',
    parentId: 'psa-portfolio',
    type: 'summary',
    name: 'Orion operating model rollout',
    clientName: 'Orion Foods',
    owner: 'Elena Rossi',
    statusLabel: 'At risk',
    workflowStatus: 'blocked',
    startDate: '2026-08-10',
    endDate: '2026-10-02',
    percentDone: 58,
  }),
  task({
    id: 'orion-discovery',
    parentId: 'orion',
    type: 'task',
    name: 'Discovery and process mapping',
    clientName: 'Orion Foods',
    owner: 'Noah Williams',
    statusLabel: 'Complete',
    workflowStatus: 'done',
    startDate: '2026-08-10',
    endDate: '2026-08-21',
    percentDone: 100,
  }),
  task({
    id: 'orion-design',
    parentId: 'orion',
    type: 'task',
    name: 'Target operating model design',
    clientName: 'Orion Foods',
    owner: 'Amelia Grant',
    statusLabel: 'Complete',
    workflowStatus: 'done',
    startDate: '2026-08-24',
    endDate: '2026-09-04',
    percentDone: 100,
  }),
  task({
    id: 'orion-build',
    parentId: 'orion',
    type: 'task',
    name: 'Workflow configuration and build',
    clientName: 'Orion Foods',
    owner: 'Lucas Meyer',
    statusLabel: 'In delivery',
    workflowStatus: 'in-progress',
    startDate: '2026-09-07',
    endDate: '2026-09-18',
    percentDone: 62,
  }),
  task({
    id: 'orion-uat-readiness',
    parentId: 'orion',
    type: 'task',
    name: 'UAT readiness workshop',
    clientName: 'Orion Foods',
    owner: 'Amelia Grant',
    statusLabel: 'Capacity risk',
    workflowStatus: 'blocked',
    startDate: '2026-09-16',
    endDate: '2026-09-22',
    percentDone: 20,
    deadlineDate: '2026-09-21',
  }),
  task({
    id: 'orion-uat',
    parentId: 'orion',
    type: 'task',
    name: 'Client UAT and issue closure',
    clientName: 'Orion Foods',
    owner: 'Sofia Martins',
    statusLabel: 'Planned',
    workflowStatus: 'not-started',
    startDate: '2026-09-23',
    endDate: '2026-09-30',
    percentDone: 0,
  }),
  task({
    id: 'orion-go-live',
    parentId: 'orion',
    type: 'milestone',
    name: 'Orion go-live · 2 Oct',
    clientName: 'Orion Foods',
    owner: 'Elena Rossi',
    statusLabel: 'Committed',
    workflowStatus: 'not-started',
    startDate: '2026-10-02',
    endDate: '2026-10-02',
    percentDone: 0,
  }),
  task({
    id: 'meridian',
    parentId: 'psa-portfolio',
    type: 'summary',
    name: 'Meridian analytics foundation',
    clientName: 'Meridian Bank',
    owner: 'Priya Shah',
    statusLabel: 'On track',
    workflowStatus: 'in-progress',
    startDate: '2026-08-31',
    endDate: '2026-10-16',
    percentDone: 34,
  }),
  task({
    id: 'meridian-discovery',
    parentId: 'meridian',
    type: 'task',
    name: 'Data landscape discovery',
    clientName: 'Meridian Bank',
    owner: 'Amelia Grant',
    statusLabel: 'In delivery',
    workflowStatus: 'in-progress',
    startDate: '2026-08-31',
    endDate: '2026-09-08',
    percentDone: 84,
  }),
  task({
    id: 'meridian-design',
    parentId: 'meridian',
    type: 'task',
    name: 'Platform and backlog design',
    clientName: 'Meridian Bank',
    owner: 'Daniel Kim',
    statusLabel: 'Ready',
    workflowStatus: 'not-started',
    startDate: '2026-09-09',
    endDate: '2026-09-18',
    percentDone: 0,
  }),
  task({
    id: 'meridian-build',
    parentId: 'meridian',
    type: 'task',
    name: 'Analytics foundation build',
    clientName: 'Meridian Bank',
    owner: 'Maya Chen',
    statusLabel: 'Planned',
    workflowStatus: 'not-started',
    startDate: '2026-09-21',
    endDate: '2026-10-07',
    percentDone: 0,
  }),
  task({
    id: 'meridian-review',
    parentId: 'meridian',
    type: 'task',
    name: 'Client validation and enablement',
    clientName: 'Meridian Bank',
    owner: 'Priya Shah',
    statusLabel: 'Planned',
    workflowStatus: 'not-started',
    startDate: '2026-10-08',
    endDate: '2026-10-14',
    percentDone: 0,
  }),
  task({
    id: 'meridian-launch',
    parentId: 'meridian',
    type: 'milestone',
    name: 'Meridian launch · 16 Oct',
    clientName: 'Meridian Bank',
    owner: 'Priya Shah',
    statusLabel: 'Forecast',
    workflowStatus: 'not-started',
    startDate: '2026-10-16',
    endDate: '2026-10-16',
    percentDone: 0,
  }),
  task({
    id: 'governance',
    parentId: 'psa-portfolio',
    type: 'summary',
    name: 'Portfolio governance',
    clientName: 'Portfolio',
    owner: 'Elena Rossi',
    statusLabel: 'Active',
    workflowStatus: 'in-progress',
    startDate: '2026-08-28',
    endDate: '2026-10-23',
    percentDone: 48,
  }),
  task({
    id: 'governance-steerco',
    parentId: 'governance',
    type: 'milestone',
    name: 'September steering committee',
    clientName: 'Portfolio',
    owner: 'Elena Rossi',
    statusLabel: 'Complete',
    workflowStatus: 'done',
    startDate: '2026-09-04',
    endDate: '2026-09-04',
    percentDone: 100,
  }),
  task({
    id: 'governance-commercial',
    parentId: 'governance',
    type: 'task',
    name: 'Fixed-fee burn and margin review',
    owner: 'Fatima Costa',
    statusLabel: 'In review',
    workflowStatus: 'in-progress',
    startDate: '2026-09-10',
    endDate: '2026-09-14',
    percentDone: 55,
  }),
  task({
    id: 'governance-capacity',
    parentId: 'governance',
    type: 'task',
    name: 'Senior consultant capacity review',
    clientName: 'Portfolio',
    owner: 'Elena Rossi',
    statusLabel: 'Action needed',
    workflowStatus: 'blocked',
    startDate: '2026-09-15',
    endDate: '2026-09-18',
    percentDone: 10,
  }),
];

export const PROFESSIONAL_SERVICES_CALENDARS: CalendarEntity[] = [
  {
    id: CALENDAR_ID,
    name: 'Client delivery calendar',
    timeZone: 'Europe/Lisbon',
    workingDays: [1, 2, 3, 4, 5],
    workingHours: [
      { start: '09:00', end: '13:00' },
      { start: '14:00', end: '18:00' },
    ],
    holidays: [],
    hoursPerDay: 8,
  },
];

export const PROFESSIONAL_SERVICES_RESOURCES: ResourceEntity[] = [
  ['elena', 'Elena Rossi', 'Delivery director', 190],
  ['amelia', 'Amelia Grant', 'Senior consultant', 180],
  ['lucas', 'Lucas Meyer', 'Solution engineer', 145],
  ['sofia', 'Sofia Martins', 'Test lead', 135],
  ['priya', 'Priya Shah', 'Engagement manager', 170],
  ['daniel', 'Daniel Kim', 'Data architect', 175],
  ['maya', 'Maya Chen', 'Analytics engineer', 150],
  ['fatima', 'Fatima Costa', 'Commercial analyst', 130],
  ['noah', 'Noah Williams', 'Business analyst', 165],
].map(
  ([id, name, role, hourlyCost]) =>
    ({
      id,
      name,
      role,
      calendarId: CALENDAR_ID,
      allocationCapacity: 1,
      hourlyCost,
    }) as ResourceEntity,
);

export const PROFESSIONAL_SERVICES_ASSIGNMENTS: AssignmentEntity[] = (
  [
    ['elena', 'orion', 0.3, 'Delivery lead'],
    ['elena', 'governance', 0.2, 'Governance'],
    ['elena', 'governance-capacity', 0.5, 'Owner'],
    ['amelia', 'orion-design', 0.6, 'Owner'],
    ['amelia', 'meridian-discovery', 0.4, 'Owner'],
    ['amelia', 'meridian-design', 0.5, 'Solution assurance'],
    ['amelia', 'orion-uat-readiness', 1, 'Owner'],
    ['lucas', 'orion-build', 1, 'Owner'],
    ['sofia', 'orion-uat', 1, 'Owner'],
    ['priya', 'meridian', 0.2, 'Delivery lead'],
    ['priya', 'meridian-review', 0.8, 'Owner'],
    ['daniel', 'meridian-design', 1, 'Owner'],
    ['maya', 'meridian-build', 1, 'Owner'],
    ['fatima', 'governance-commercial', 1, 'Owner'],
  ] as const
).map(([resourceId, taskId, allocationUnits, responsibility]) => ({
  id: `psa-${resourceId}-${taskId}`,
  resourceId,
  taskId,
  allocationUnits,
  responsibility,
}));

const dependencyPairs = [
  ['orion-discovery', 'orion-design'],
  ['orion-design', 'orion-uat-readiness', 'client-handoff'],
  ['orion-build', 'orion-uat', 'client-handoff'],
  ['orion-uat-readiness', 'orion-uat', 'client-handoff'],
  ['orion-uat', 'orion-go-live', 'client-handoff'],
  ['meridian-discovery', 'meridian-design'],
  ['meridian-design', 'meridian-build'],
  ['meridian-build', 'meridian-review'],
  ['meridian-review', 'meridian-launch'],
] as const;
export const PROFESSIONAL_SERVICES_DEPENDENCIES: DependencyEntity[] =
  dependencyPairs.map(([predecessorTaskId, successorTaskId, kind]) => ({
    id: `psa-${kind ?? 'dependency'}-${predecessorTaskId}-${successorTaskId}`,
    predecessorTaskId,
    successorTaskId,
    type: 'finish-to-start',
    lagDays: 0,
  }));

function approvedHours(start: string, end: string) {
  const { workingDays, hoursPerDay = 8 } = PROFESSIONAL_SERVICES_CALENDARS[0];
  const dayCount = diffInCalendarDays(end, start) + 1;
  let hours = 0;
  for (let offset = 0; offset < dayCount; offset++) {
    const weekday = parseIsoDate(addDays(start, offset)).getUTCDay();
    if (workingDays.includes(weekday)) hours += hoursPerDay;
  }
  return hours;
}

const approvedDateOverrides: Partial<
  Record<string, readonly [ISODateString, ISODateString]>
> = {
  'orion-build': ['2026-09-07', '2026-09-16'],
  'orion-uat-readiness': ['2026-09-14', '2026-09-18'],
  'orion-uat': ['2026-09-21', '2026-09-28'],
};

export const PROFESSIONAL_SERVICES_BASELINES: BaselineSnapshot[] = [
  {
    id: 'psa-approved-q3',
    name: 'Approved Q3 client plan',
    capturedAt: '2026-08-07T11:00:00Z',
    tasks: PROFESSIONAL_SERVICES_TASKS.filter(
      (item) => item.type !== 'milestone',
    ).map((item) => {
      const [startDate, endDate] = approvedDateOverrides[item.id] ?? [
        item.startDate,
        item.endDate ?? item.startDate,
      ];
      return {
        taskId: item.id,
        startDate,
        endDate,
        duration: approvedHours(startDate, endDate),
        progressPercent: item.type === 'summary' ? (item.percentDone ?? 0) : 0,
      };
    }),
  },
];
