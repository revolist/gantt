export type ErpConflictCategory =
  | 'sequence'
  | 'plan'
  | 'capacity'
  | 'availability'
  | 'materials';
export type ErpConflictSeverity = 'blocking' | 'warning';

export const ERP_CONFLICT_RULES = [
  {
    kind: 'dependency-overlap',
    category: 'sequence',
    severity: 'blocking',
    title: 'Dependency overlap',
    description: 'A successor starts before its predecessor finishes.',
    rule: 'successor.start < predecessor.end',
    fixLabel: 'Shift after predecessor',
  },
  {
    kind: 'minimum-wait',
    category: 'sequence',
    severity: 'blocking',
    title: 'Wait time ignored',
    description: 'A successor starts before the required wait has elapsed.',
    rule: 'successor.start < predecessor.end + wait',
    fixLabel: 'Add required buffer',
  },
  {
    kind: 'out-of-sequence',
    category: 'sequence',
    severity: 'blocking',
    title: 'Routing order broken',
    description: 'A routing step starts before the preceding step finishes.',
    rule: 'step.start < previousStep.end',
    fixLabel: 'Resequence',
  },
  {
    kind: 'baseline-slip',
    category: 'plan',
    severity: 'warning',
    title: 'Slip vs baseline',
    description: 'An operation finishes after the approved baseline.',
    rule: 'operation.end > baseline.end',
    fixLabel: 'Review baseline',
  },
  {
    kind: 'late-commitment',
    category: 'plan',
    severity: 'warning',
    title: 'Late vs commit date',
    description: 'The final operation finishes after the customer commitment.',
    rule: 'lastOperation.end > commitment',
    fixLabel: 'Review delivery',
  },
  {
    kind: 'frozen-window',
    category: 'plan',
    severity: 'warning',
    title: 'Change in frozen period',
    description: 'A change to the approved plan affects the frozen period.',
    rule: 'changed date is inside the frozen window',
    fixLabel: 'Review approval',
  },
  {
    kind: 'work-center-overlap',
    category: 'capacity',
    severity: 'blocking',
    title: 'Work center double-booked',
    description: 'Two operations occupy the same exclusive work center.',
    rule: 'both operations occupy the same work center and day',
    fixLabel: 'Find available time',
  },
  {
    kind: 'capacity-overload',
    category: 'capacity',
    severity: 'blocking',
    title: 'Capacity overload',
    description: 'Booked hours exceed the work center’s daily capacity.',
    rule: 'booked hours > available hours',
    fixLabel: 'Review capacity',
  },
  {
    kind: 'missing-skill',
    category: 'capacity',
    severity: 'blocking',
    title: 'People or skill gap',
    description: 'No eligible operator with the required skill is available.',
    rule: 'required skill is unavailable on an occupied day',
    fixLabel: 'Review operators',
  },
  {
    kind: 'non-working-day',
    category: 'availability',
    severity: 'blocking',
    title: 'Non-working day',
    description: 'An operation is booked outside its working calendar.',
    rule: 'occupied day falls outside the working calendar',
    fixLabel: 'Snap to work days',
  },
  {
    kind: 'maintenance-overlap',
    category: 'availability',
    severity: 'blocking',
    title: 'Machine or tool down',
    description: 'An operation overlaps a work center’s maintenance window.',
    rule: 'operation intersects maintenance',
    fixLabel: 'Move after maintenance',
  },
  {
    kind: 'gate-signoff',
    category: 'availability',
    severity: 'blocking',
    title: 'Quality gate not passed',
    description: 'An operation starts before a required gate is signed off.',
    rule: 'operation.start < approval date',
    fixLabel: 'Review gate',
  },
  {
    kind: 'supplier-hold',
    category: 'materials',
    severity: 'blocking',
    title: 'Supplier hold',
    description: 'A required material is on hold at the operation start date.',
    rule: 'material status is held',
    fixLabel: 'Review supplier hold',
  },
  {
    kind: 'upstream-hold',
    category: 'materials',
    severity: 'blocking',
    title: 'Blocked by upstream hold',
    description: 'A predecessor requires material that remains on hold.',
    rule: 'a predecessor is blocked by a hold',
    fixLabel: 'Review downstream plan',
  },
  {
    kind: 'material-shortage',
    category: 'materials',
    severity: 'blocking',
    title: 'Missing material',
    description:
      'Stock and receipts cannot cover demand at the operation start date.',
    rule: 'required quantity > available stock',
    fixLabel: 'Review material availability',
  },
] as const satisfies readonly {
  kind: string;
  category: ErpConflictCategory;
  severity: ErpConflictSeverity;
  title: string;
  description: string;
  rule: string;
  fixLabel: string;
}[];

export type ErpConflictKind = (typeof ERP_CONFLICT_RULES)[number]['kind'];

export interface ErpConflictOperation {
  id: string;
  name: string;
  orderNumber: string;
  workCenter: string;
  /** Inclusive plant-calendar dates. Date-time values use their civil date. */
  startDate: string;
  endDate?: string;
  sequence?: number;
  hoursPerDay?: number;
  requiredSkill?: string;
  operatorIds?: readonly string[];
  calendarId?: string;
  /** Working-day schedules skip non-working days inside their date range. */
  calendarMode?: 'working' | 'continuous';
  gateIds?: readonly string[];
  material?: string;
  materialQuantity?: number;
}

export interface ErpConflictInput {
  operations: readonly ErpConflictOperation[];
  dependencies?: readonly {
    predecessorId: string;
    successorId: string;
    minimumWaitDays?: number;
  }[];
  baselines?: readonly {
    operationId: string;
    startDate: string;
    endDate: string;
  }[];
  orders?: readonly { orderNumber: string; commitmentDate: string }[];
  /** Weekdays use JavaScript numbering, Sunday = 0. */
  calendars?: readonly {
    id: string;
    workingDays: readonly number[];
    holidays?: readonly string[];
  }[];
  workCenters?: readonly {
    id: string;
    exclusive?: boolean;
    dailyHours?: number;
    calendarId?: string;
  }[];
  operators?: readonly {
    id: string;
    skills: readonly string[];
    unavailableDates?: readonly string[];
  }[];
  maintenance?: readonly {
    workCenter: string;
    startDate: string;
    endDate: string;
    label?: string;
  }[];
  gates?: readonly { id: string; name: string; approvedDate?: string }[];
  materials?: readonly {
    id: string;
    name: string;
    hold?: boolean;
    holdUntil?: string;
    stock?: number;
    receipts?: readonly { date: string; quantity: number }[];
  }[];
  today?: string;
  frozenDays?: number;
}

export interface ErpConflict {
  id: string;
  kind: ErpConflictKind;
  category: ErpConflictCategory;
  severity: ErpConflictSeverity;
  title: string;
  detail: string;
  operationId: string;
  orderNumber: string;
  relatedOperationIds: readonly string[];
  /** Earliest possible new start for rules with a safe directional repair. */
  earliestFixDate?: string;
  /** A measurable degree of conflict when the underlying rule provides one. */
  magnitude?: number;
}

const dayMs = 86_400_000;
const day = (value: string | undefined) =>
  Date.parse(`${value?.slice(0, 10)}T00:00:00Z`) / dayMs;
const date = (value: number) =>
  new Date(value * dayMs).toISOString().slice(0, 10);
const pluralDays = (value: number) =>
  `${value} ${value === 1 ? 'day' : 'days'}`;
const rules = new Map(ERP_CONFLICT_RULES.map((rule) => [rule.kind, rule]));

type Calendar = NonNullable<ErpConflictInput['calendars']>[number];
type ScheduledOperation = ErpConflictOperation & {
  start: number;
  end: number;
  calendar?: Calendar;
};
type AddIssue = (
  kind: ErpConflictKind,
  operation: ScheduledOperation,
  detail: string,
  context?: {
    related?: readonly string[];
    key?: string;
    fixStart?: number;
    magnitude?: number;
  },
) => void;

function indexBy<T, K>(
  values: readonly T[] | undefined,
  select: (value: T) => K,
) {
  return new Map((values ?? []).map((value) => [select(value), value]));
}

function groupBy<T>(values: readonly T[], key: (value: T) => string) {
  const groups = new Map<string, T[]>();
  for (const value of values) {
    const id = key(value);
    const group = groups.get(id) ?? [];
    group.push(value);
    groups.set(id, group);
  }
  return groups;
}

function isWorkingDay(calendar: Calendar | undefined, value: number) {
  if (!calendar) return true;
  return (
    calendar.workingDays.includes(new Date(value * dayMs).getUTCDay()) &&
    !calendar.holidays?.includes(date(value))
  );
}

function occupies(operation: ScheduledOperation, value: number) {
  return (
    value >= operation.start &&
    value <= operation.end &&
    (operation.calendarMode === 'continuous' ||
      isWorkingDay(operation.calendar, value))
  );
}

function findDay(
  start: number,
  end: number,
  matching: (value: number) => boolean,
) {
  for (let value = start; value <= end; value++) {
    if (matching(value)) return value;
  }
  return undefined;
}

function scheduledOperations(input: ErpConflictInput) {
  const calendars = indexBy(input.calendars, ({ id }) => id);
  const centers = indexBy(input.workCenters, ({ id }) => id);
  return input.operations.flatMap((operation): ScheduledOperation[] => {
    const start = day(operation.startDate);
    const end = day(operation.endDate ?? operation.startDate);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start)
      return [];
    const calendarId =
      operation.calendarId ?? centers.get(operation.workCenter)?.calendarId;
    return [
      {
        ...operation,
        start,
        end,
        calendar: calendarId ? calendars.get(calendarId) : undefined,
      },
    ];
  });
}

function checkSequence(
  operations: readonly ScheduledOperation[],
  input: ErpConflictInput,
  add: AddIssue,
) {
  const byId = indexBy(operations, ({ id }) => id);
  for (const edge of input.dependencies ?? []) {
    const predecessor = byId.get(edge.predecessorId);
    const successor = byId.get(edge.successorId);
    if (!predecessor || !successor) continue;
    const wait = edge.minimumWaitDays ?? 0;
    const earliest = predecessor.end + wait;
    if (successor.start < predecessor.end) {
      const overlap = predecessor.end - successor.start;
      add(
        'dependency-overlap',
        successor,
        `${successor.name} starts ${pluralDays(overlap)} before ${predecessor.name} finishes.`,
        {
          related: [predecessor.id],
          key: predecessor.id,
          fixStart: earliest,
          magnitude: overlap,
        },
      );
    }
    if (wait > 0 && successor.start < earliest) {
      add(
        'minimum-wait',
        successor,
        `${successor.name} requires a wait of ${pluralDays(wait)} after ${predecessor.name}.`,
        {
          related: [predecessor.id],
          key: predecessor.id,
          fixStart: earliest,
          magnitude: earliest - successor.start,
        },
      );
    }
  }

  for (const group of groupBy(
    operations.filter(({ sequence }) => sequence !== undefined),
    ({ orderNumber }) => orderNumber,
  ).values()) {
    const ordered = [...group].sort((a, b) => a.sequence! - b.sequence!);
    for (let i = 1; i < ordered.length; i++) {
      const current = ordered[i];
      const previous = ordered[i - 1];
      if (
        current.sequence === previous.sequence ||
        current.start >= previous.end
      )
        continue;
      add(
        'out-of-sequence',
        current,
        `${current.name} starts before routing step ${previous.name} finishes.`,
        {
          related: [previous.id],
          key: previous.id,
          fixStart: previous.end,
          magnitude: previous.end - current.start,
        },
      );
    }
  }
}

function checkPlan(
  operations: readonly ScheduledOperation[],
  input: ErpConflictInput,
  add: AddIssue,
) {
  const baselines = indexBy(input.baselines, ({ operationId }) => operationId);
  const today = day(input.today);
  const frozenEnd = today + (input.frozenDays ?? -1);
  const frozen = (value: number) => value >= today && value <= frozenEnd;
  for (const operation of operations) {
    const baseline = baselines.get(operation.id);
    if (!baseline) continue;
    const start = day(baseline.startDate);
    const end = day(baseline.endDate);
    if (operation.end > end) {
      const slip = operation.end - end;
      add(
        'baseline-slip',
        operation,
        `${operation.name} finishes ${pluralDays(slip)} after the approved baseline.`,
        { magnitude: slip },
      );
    }
    const startChanged =
      operation.start !== start && (frozen(operation.start) || frozen(start));
    const endChanged =
      operation.end !== end && (frozen(operation.end) || frozen(end));
    if (startChanged || endChanged) {
      add(
        'frozen-window',
        operation,
        `${operation.name} changes the approved schedule inside the frozen period ending ${date(frozenEnd)}.`,
      );
    }
  }

  const byOrder = groupBy(operations, ({ orderNumber }) => orderNumber);
  for (const order of input.orders ?? []) {
    const final = byOrder
      .get(order.orderNumber)
      ?.reduce((last, operation) =>
        operation.end > last.end ? operation : last,
      );
    const commitment = day(order.commitmentDate);
    if (!final || !(final.end > commitment)) continue;
    const slip = final.end - commitment;
    add(
      'late-commitment',
      final,
      `${order.orderNumber} finishes ${pluralDays(slip)} after its ${date(commitment)} commitment.`,
      { magnitude: slip },
    );
  }
}

function checkCapacity(
  operations: readonly ScheduledOperation[],
  input: ErpConflictInput,
  add: AddIssue,
) {
  const operators = indexBy(input.operators, ({ id }) => id);
  for (const operation of operations) {
    if (!operation.requiredSkill) continue;
    const candidates = operation.operatorIds
      ? operation.operatorIds.flatMap((id) => operators.get(id) ?? [])
      : [...operators.values()];
    const qualified = candidates.filter(({ skills }) =>
      skills.includes(operation.requiredSkill!),
    );
    const uncovered = findDay(
      operation.start,
      operation.end,
      (value) =>
        occupies(operation, value) &&
        !qualified.some(
          ({ unavailableDates }) => !unavailableDates?.includes(date(value)),
        ),
    );
    if (uncovered !== undefined) {
      add(
        'missing-skill',
        operation,
        `${operation.name} has no available operator with ${operation.requiredSkill} on ${date(uncovered)}.`,
      );
    }
  }

  const byCenter = groupBy(operations, ({ workCenter }) => workCenter);
  for (const center of input.workCenters ?? []) {
    const queue = [...(byCenter.get(center.id) ?? [])].sort(
      (a, b) => a.start - b.start,
    );
    if (center.exclusive) checkExclusiveCenter(center.id, queue, add);
    if (center.dailyHours !== undefined)
      checkDailyLoad(center.id, center.dailyHours, queue, add);
  }
}

function checkExclusiveCenter(
  center: string,
  queue: readonly ScheduledOperation[],
  add: AddIssue,
) {
  for (const [i, operation] of queue.entries()) {
    for (
      let j = i + 1;
      j < queue.length && queue[j].start <= operation.end;
      j++
    ) {
      const other = queue[j];
      const overlap = findDay(
        other.start,
        Math.min(operation.end, other.end),
        (value) => occupies(operation, value) && occupies(other, value),
      );
      if (overlap === undefined) continue;
      add(
        'work-center-overlap',
        other,
        `${operation.name} and ${other.name} both occupy ${center} on ${date(overlap)}.`,
        {
          related: [operation.id],
          key: [operation.id, other.id].sort().join(':'),
          fixStart: operation.end + 1,
        },
      );
    }
  }
}

function checkDailyLoad(
  center: string,
  maximum: number,
  queue: readonly ScheduledOperation[],
  add: AddIssue,
) {
  const bookings = new Map<
    number,
    { hours: number; operations: ScheduledOperation[] }
  >();
  for (const operation of queue) {
    if (!operation.hoursPerDay || operation.hoursPerDay < 0) continue;
    for (let value = operation.start; value <= operation.end; value++) {
      if (!occupies(operation, value)) continue;
      const booking = bookings.get(value) ?? { hours: 0, operations: [] };
      booking.hours += operation.hoursPerDay;
      booking.operations.push(operation);
      bookings.set(value, booking);
    }
  }
  for (const [value, booking] of bookings) {
    if (booking.hours <= maximum) continue;
    const [operation, ...others] = booking.operations;
    add(
      'capacity-overload',
      operation,
      `${center} has ${booking.hours} h booked against ${maximum} h available on ${date(value)}.`,
      {
        related: others.map(({ id }) => id),
        key: `${center}:${date(value)}`,
        magnitude: booking.hours - maximum,
      },
    );
  }
}

function checkAvailability(
  operations: readonly ScheduledOperation[],
  input: ErpConflictInput,
  add: AddIssue,
) {
  const gates = indexBy(input.gates, ({ id }) => id);
  const maintenance = groupBy(
    input.maintenance ?? [],
    ({ workCenter }) => workCenter,
  );
  for (const operation of operations) {
    const nonWorking =
      operation.calendarMode === 'continuous'
        ? findDay(
            operation.start,
            operation.end,
            (value) => !isWorkingDay(operation.calendar, value),
          )
        : [operation.start, operation.end].find(
            (value) => !isWorkingDay(operation.calendar, value),
          );
    if (nonWorking !== undefined) {
      add(
        'non-working-day',
        operation,
        `${operation.name} is scheduled on non-working day ${date(nonWorking)}.`,
        { fixStart: operation.start },
      );
    }

    for (const window of maintenance.get(operation.workCenter) ?? []) {
      const start = day(window.startDate);
      const end = day(window.endDate);
      const overlap = findDay(
        Math.max(start, operation.start),
        Math.min(end, operation.end),
        (value) => occupies(operation, value),
      );
      if (overlap === undefined) continue;
      add(
        'maintenance-overlap',
        operation,
        `${operation.name} overlaps ${window.label ?? 'maintenance'} at ${operation.workCenter} on ${date(overlap)}.`,
        {
          key: `${window.workCenter}:${window.startDate}`,
          fixStart: end + 1,
        },
      );
    }

    for (const id of operation.gateIds ?? []) {
      const gate = gates.get(id);
      const approval = day(gate?.approvedDate);
      if (approval <= operation.start) continue;
      add(
        'gate-signoff',
        operation,
        `${operation.name} requires sign-off from ${gate?.name ?? id} before it can start.`,
        {
          key: id,
          fixStart: Number.isFinite(approval) ? approval : undefined,
        },
      );
    }
  }
}

function checkMaterials(
  operations: readonly ScheduledOperation[],
  input: ErpConflictInput,
  add: AddIssue,
) {
  const materials = indexBy(input.materials, ({ id }) => id);
  const byId = indexBy(operations, ({ id }) => id);
  const successors = groupBy(
    input.dependencies ?? [],
    ({ predecessorId }) => predecessorId,
  );
  const materialBookings = groupBy(
    operations.filter(({ material }) => material !== undefined),
    ({ material }) => material!,
  );
  for (const [id, bookings] of materialBookings) {
    const material = materials.get(id);
    if (!material) continue;
    const holdUntil = material.holdUntil ? day(material.holdUntil) : Infinity;
    for (const operation of bookings) {
      if (!material.hold || operation.start >= holdUntil) continue;
      add(
        'supplier-hold',
        operation,
        `${material.name} is on supplier hold for ${operation.name}.`,
      );
      const visited = new Set([operation.id]);
      for (const predecessor of visited) {
        for (const edge of successors.get(predecessor) ?? []) {
          const successor = byId.get(edge.successorId);
          if (
            !successor ||
            visited.has(successor.id) ||
            successor.start >= holdUntil
          )
            continue;
          visited.add(successor.id);
          add(
            'upstream-hold',
            successor,
            `${successor.name} waits on ${operation.name}, which is on supplier hold.`,
            { related: [operation.id], key: operation.id },
          );
        }
      }
    }
    if (material.stock !== undefined) checkInventory(material, bookings, add);
  }
}

function checkInventory(
  material: NonNullable<ErpConflictInput['materials']>[number],
  bookings: readonly ScheduledOperation[],
  add: AddIssue,
) {
  let available = material.stock ?? 0;
  let received = 0;
  const receipts = [...(material.receipts ?? [])].sort(
    (a, b) => day(a.date) - day(b.date),
  );
  const demand = [...bookings].sort(
    (a, b) => a.start - b.start || a.id.localeCompare(b.id),
  );
  for (const operation of demand) {
    const quantity = operation.materialQuantity ?? 0;
    if (quantity <= 0) continue;
    while (
      received < receipts.length &&
      day(receipts[received].date) <= operation.start
    ) {
      available += receipts[received++].quantity;
    }
    if (available < quantity) {
      add(
        'material-shortage',
        operation,
        `${operation.name} requires ${quantity} of ${material.name}, with ${Math.max(available, 0)} available on ${date(operation.start)}.`,
        { magnitude: quantity - available },
      );
    }
    available -= quantity;
  }
}

/** Computes conflict cards from current ERP facts without repairing or persisting the plan. */
export function detectErpConflicts(input: ErpConflictInput): ErpConflict[] {
  const operations = scheduledOperations(input);
  const issues = new Map<string, ErpConflict>();
  const add: AddIssue = (kind, operation, detail, context = {}) => {
    const rule = rules.get(kind)!;
    const id = JSON.stringify([kind, operation.id, context.key ?? null]);
    issues.set(id, {
      id,
      kind,
      category: rule.category,
      severity: rule.severity,
      title: rule.title,
      detail,
      operationId: operation.id,
      orderNumber: operation.orderNumber,
      relatedOperationIds: context.related ?? [],
      earliestFixDate: Number.isFinite(context.fixStart)
        ? date(context.fixStart!)
        : undefined,
      magnitude: context.magnitude,
    });
  };
  checkSequence(operations, input, add);
  checkPlan(operations, input, add);
  checkCapacity(operations, input, add);
  checkAvailability(operations, input, add);
  checkMaterials(operations, input, add);
  return [...issues.values()];
}

type ErpCivilDate = `${number}-${number}-${number}`;

export interface ErpSafeFix {
  conflictId: string;
  operationId: string;
  startDate: ErpCivilDate;
  endDate: ErpCivilDate;
}

function applyFix(input: ErpConflictInput, fix: ErpSafeFix): ErpConflictInput {
  return {
    ...input,
    operations: input.operations.map((operation) =>
      operation.id === fix.operationId
        ? { ...operation, startDate: fix.startDate, endDate: fix.endDate }
        : operation,
    ),
  };
}

function finishForMove(operation: ScheduledOperation, start: number) {
  if (operation.calendarMode === 'continuous' || !operation.calendar) {
    return start + operation.end - operation.start;
  }
  let remaining = 0;
  for (let value = operation.start; value <= operation.end; value++) {
    if (occupies(operation, value)) remaining++;
  }
  // An authored booking wholly outside its calendar still occupies at least one day.
  remaining = Math.max(remaining, 1);
  const limit = start + (operation.end - operation.start + 1) * 7 + 60;
  return findDay(start, limit, (value) => {
    if (isWorkingDay(operation.calendar, value)) remaining--;
    return remaining === 0;
  });
}

/** Finds a duration-preserving move that removes the requested issue without adding or worsening others. */
export function suggestErpConflictFix(
  input: ErpConflictInput,
  conflictId: string,
): ErpSafeFix | undefined {
  const before = indexBy(detectErpConflicts(input), ({ id }) => id);
  const conflict = before.get(conflictId);
  if (!conflict?.earliestFixDate) return;
  const operation = scheduledOperations(input).find(
    ({ id }) => id === conflict.operationId,
  );
  if (!operation) return;

  const earliest = day(conflict.earliestFixDate);
  for (let start = earliest; start <= earliest + 30; start++) {
    if (!isWorkingDay(operation.calendar, start)) continue;
    const end = finishForMove(operation, start);
    if (
      end === undefined ||
      (start === operation.start && end === operation.end)
    )
      continue;
    const proposal = {
      conflictId,
      operationId: operation.id,
      startDate: date(start) as ErpCivilDate,
      endDate: date(end) as ErpCivilDate,
    };
    const after = detectErpConflicts(applyFix(input, proposal));
    const safe = after.every((issue) => {
      const earlier = before.get(issue.id);
      return (
        issue.id !== conflictId &&
        earlier &&
        (issue.magnitude ?? 0) <= (earlier.magnitude ?? 0)
      );
    });
    if (safe) return proposal;
  }
}

/** Computes a batch against one rolling plan so independently safe moves cannot collide. */
export function planErpSafeFixes(input: ErpConflictInput): ErpSafeFix[] {
  const fixes = new Map<string, ErpSafeFix>();
  let current = input;
  for (const { id } of detectErpConflicts(input)) {
    const fix = suggestErpConflictFix(current, id);
    if (!fix) continue;
    fixes.set(fix.operationId, fix);
    current = applyFix(current, fix);
  }
  return [...fixes.values()];
}
