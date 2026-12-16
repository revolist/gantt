import {
  badgeClassName,
  createControlId,
  createDialogButton,
  createDialogCloseButton,
} from '@revolist/ui';
import { renderPreactInto } from '@revolist/ui/preact-mount';
import { renderErpSegments } from './erp-cockpit-views';
import arrowDown from '@fortawesome/fontawesome-free/svgs/solid/arrow-down.svg?url';
import arrowRight from '@fortawesome/fontawesome-free/svgs/solid/arrow-right.svg?url';
import box from '@fortawesome/fontawesome-free/svgs/solid/box-open.svg?url';
import calendar from '@fortawesome/fontawesome-free/svgs/solid/calendar-xmark.svg?url';
import capacity from '@fortawesome/fontawesome-free/svgs/solid/chart-column.svg?url';
import diamond from '@fortawesome/fontawesome-free/svgs/solid/diamond.svg?url';
import flag from '@fortawesome/fontawesome-free/svgs/solid/flag.svg?url';
import layers from '@fortawesome/fontawesome-free/svgs/solid/layer-group.svg?url';
import link from '@fortawesome/fontawesome-free/svgs/solid/code-branch.svg?url';
import lock from '@fortawesome/fontawesome-free/svgs/solid/lock.svg?url';
import reorder from '@fortawesome/fontawesome-free/svgs/solid/sort.svg?url';
import snow from '@fortawesome/fontawesome-free/svgs/solid/snowflake.svg?url';
import stopwatch from '@fortawesome/fontawesome-free/svgs/solid/stopwatch.svg?url';
import users from '@fortawesome/fontawesome-free/svgs/solid/users.svg?url';
import wrench from '@fortawesome/fontawesome-free/svgs/solid/wrench.svg?url';
import {
  ERP_CONFLICT_RULES,
  type ErpConflict,
  type ErpConflictKind,
} from './erp-conflicts';
import './erp-conflict-panel.scss';

export interface ErpConflictPanelItem {
  conflict: ErpConflict;
  groupName?: string;
  /** Present only after the application has validated this proposal. */
  fixLabel?: string;
  canApplyFix?: boolean;
}

type ActionResult = void | boolean | string;
type Translate = (
  message: string,
  values?: Record<string, string | number>,
) => string;

export interface ErpConflictPanelOptions {
  releaseLabel?: string;
  translate?: Translate;
  onInspect(conflict: ErpConflict): void;
  onApplyFix(conflict: ErpConflict): ActionResult | Promise<ActionResult>;
  onApplySafeFixes(
    conflicts: readonly ErpConflict[],
  ): ActionResult | Promise<ActionResult>;
}

type Severity = ErpConflict['severity'];
type Filter = 'all' | Severity;
type Mode = 'list' | 'types';
type SampleTone =
  | 'active'
  | 'ready'
  | 'planned'
  | 'blocking'
  | 'warning'
  | 'baseline'
  | 'hold'
  | 'gate';

interface Mark {
  start: number;
  length: number;
  row: 1 | 2;
  tone: SampleTone;
  label?: string;
}

const categoryDetails = {
  sequence: ['Sequence', 'Order and timing between steps'],
  plan: [
    'Plan and promise',
    'Drift from the approved plan or the customer date',
  ],
  capacity: ['Capacity', 'Work centers and people'],
  availability: ['Availability', 'Calendars, machines and sign-offs'],
  materials: ['Materials', 'Stock, suppliers and holds'],
} as const;

const samples: Record<
  ErpConflictKind,
  { icon: string; marks: readonly Mark[] }
> = {
  'dependency-overlap': {
    icon: link,
    marks: [
      { start: 0, length: 8, row: 1, tone: 'active', label: 'Coating' },
      { start: 6, length: 6, row: 2, tone: 'planned', label: 'Final assembly' },
      { start: 6, length: 2, row: 2, tone: 'blocking' },
    ],
  },
  'minimum-wait': {
    icon: stopwatch,
    marks: [
      { start: 0, length: 6, row: 1, tone: 'active', label: 'Coating' },
      { start: 6, length: 5, row: 2, tone: 'planned', label: 'Assembly' },
      { start: 6, length: 2, row: 2, tone: 'blocking' },
    ],
  },
  'out-of-sequence': {
    icon: reorder,
    marks: [
      {
        start: 1,
        length: 5,
        row: 1,
        tone: 'planned',
        label: 'Op 20 · Assemble',
      },
      { start: 1, length: 5, row: 1, tone: 'blocking' },
      { start: 7, length: 5, row: 2, tone: 'active', label: 'Op 10 · Machine' },
    ],
  },
  'baseline-slip': {
    icon: arrowRight,
    marks: [
      { start: 2, length: 6, row: 2, tone: 'baseline' },
      {
        start: 4,
        length: 6,
        row: 1,
        tone: 'active',
        label: 'Machine housings',
      },
      { start: 8, length: 2, row: 1, tone: 'warning' },
    ],
  },
  'late-commitment': {
    icon: flag,
    marks: [
      {
        start: 2,
        length: 9,
        row: 2,
        tone: 'active',
        label: 'Customer delivery',
      },
      { start: 9, length: 2, row: 2, tone: 'warning' },
    ],
  },
  'frozen-window': {
    icon: snow,
    marks: [
      { start: 0, length: 5, row: 1, tone: 'warning', label: 'Frozen' },
      { start: 3, length: 5, row: 2, tone: 'active', label: 'Load PLC' },
    ],
  },
  'work-center-overlap': {
    icon: layers,
    marks: [
      {
        start: 2,
        length: 6,
        row: 1,
        tone: 'ready',
        label: 'Factory acceptance',
      },
      { start: 5, length: 5, row: 2, tone: 'gate', label: 'Pump QA gate' },
      { start: 5, length: 3, row: 1, tone: 'blocking' },
      { start: 5, length: 3, row: 2, tone: 'blocking' },
    ],
  },
  'capacity-overload': { icon: capacity, marks: [] },
  'missing-skill': {
    icon: users,
    marks: [
      { start: 2, length: 7, row: 1, tone: 'ready', label: 'Panel wiring' },
      { start: 6, length: 3, row: 1, tone: 'blocking' },
    ],
  },
  'non-working-day': {
    icon: calendar,
    marks: [
      { start: 2, length: 8, row: 1, tone: 'active', label: 'Fabricate' },
      { start: 5, length: 2, row: 1, tone: 'blocking' },
    ],
  },
  'maintenance-overlap': {
    icon: wrench,
    marks: [
      { start: 6, length: 3, row: 1, tone: 'baseline', label: 'Maintenance' },
      {
        start: 3,
        length: 5,
        row: 2,
        tone: 'active',
        label: 'Machine housings',
      },
      { start: 6, length: 2, row: 2, tone: 'blocking' },
    ],
  },
  'gate-signoff': {
    icon: diamond,
    marks: [
      { start: 5, length: 4, row: 1, tone: 'gate', label: 'Gate open' },
      { start: 4, length: 6, row: 2, tone: 'planned', label: 'Ship batch' },
      { start: 4, length: 1, row: 2, tone: 'blocking' },
    ],
  },
  'supplier-hold': {
    icon: lock,
    marks: [
      { start: 2, length: 7, row: 1, tone: 'hold', label: 'Coating · on hold' },
    ],
  },
  'upstream-hold': {
    icon: arrowDown,
    marks: [
      { start: 0, length: 6, row: 1, tone: 'hold', label: 'Coating' },
      {
        start: 6,
        length: 5,
        row: 2,
        tone: 'blocking',
        label: 'Final assembly waiting',
      },
    ],
  },
  'material-shortage': {
    icon: box,
    marks: [
      { start: 7, length: 5, row: 1, tone: 'warning', label: 'Parts arrive' },
      { start: 4, length: 6, row: 2, tone: 'planned', label: 'Final assembly' },
      { start: 4, length: 3, row: 2, tone: 'blocking' },
    ],
  },
};

const severityLabel = { blocking: 'Blocking', warning: 'Warning' } as const;

const defaultTranslate: Translate = (message, values) =>
  message.replace(/\{(\w+)\}/g, (match, key: string) =>
    String(values?.[key] ?? match),
  );

function element<K extends keyof HTMLElementTagNameMap>(
  document: Document,
  tag: K,
  className: string,
  ...children: (Node | string)[]
) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

function badge(document: Document, label: string, tone?: Severity) {
  const node = element(
    document,
    'span',
    `${badgeClassName({ variant: 'neutral' })} erp-conflict-badge`,
    label,
  );
  if (tone) node.dataset.tone = tone;
  return node;
}

function icon(document: Document, source: string) {
  const glyph = element(document, 'img', '');
  glyph.src = source;
  glyph.alt = '';
  glyph.height = 16;
  glyph.width = 16;
  return element(document, 'span', 'erp-conflict-icon', glyph);
}

function sampleChart(document: Document, kind: ErpConflictKind, t: Translate) {
  const week = [4, 5, 6, 7, 8, 9, 10].map(
    (day) => new Date(Date.UTC(2026, 0, day + 1)),
  );
  const weekdayFormat = new Intl.DateTimeFormat(
    document.documentElement.lang || 'en',
    {
      weekday: 'narrow',
      timeZone: 'UTC',
    },
  );
  const calendar = element(document, 'div', 'erp-conflict-sample__days');
  for (const [index, day] of [...week, ...week].entries()) {
    const cell = element(document, 'span', '', weekdayFormat.format(day));
    if (index % 7 > 4) cell.className = 'erp-conflict-sample__weekend';
    calendar.append(cell);
  }
  const lane = element(document, 'div', 'erp-conflict-sample__lane');
  for (const mark of samples[kind].marks) {
    const bar = element(
      document,
      'span',
      `erp-conflict-sample__mark is-${mark.tone}`,
      mark.label ? t(mark.label) : '',
    );
    bar.style.setProperty('--erp-conflict-start', String(mark.start));
    bar.style.setProperty('--erp-conflict-length', String(mark.length));
    bar.style.setProperty('--erp-conflict-row', String(mark.row));
    lane.append(bar);
  }
  if (kind === 'capacity-overload') {
    const bars = element(document, 'div', 'erp-conflict-sample__capacity');
    for (const load of [42, 59, 70, 81, 72, 0, 0, 52, 110, 117, 87, 62, 0, 0]) {
      const column = element(document, 'i', '');
      column.style.height = `${load / 1.25}%`;
      if (load > 100) column.className = 'is-overload';
      bars.append(column);
    }
    bars.append(
      element(document, 'span', 'erp-conflict-sample__limit', t('Capacity')),
    );
    lane.append(bars);
  }
  const chart = element(document, 'div', 'erp-conflict-sample', calendar, lane);
  chart.setAttribute('aria-hidden', 'true');
  return chart;
}

function renderRuleCatalog(document: Document, t: Translate) {
  const catalog = element(document, 'div', 'erp-conflict-catalog');
  for (const [key, [title, description]] of Object.entries(categoryDetails)) {
    const rules = ERP_CONFLICT_RULES.filter(({ category }) => category === key);
    const heading = element(
      document,
      'div',
      'erp-conflict-catalog__heading',
      element(document, 'h4', '', t(title)),
      badge(document, String(rules.length)),
      element(document, 'span', '', t(description)),
    );
    const cards = element(document, 'div', 'erp-conflict-catalog__grid');
    for (const rule of rules) {
      const header = element(
        document,
        'header',
        'erp-conflict-card__heading',
        icon(document, samples[rule.kind].icon),
        element(document, 'h5', '', t(rule.title)),
        badge(document, t(severityLabel[rule.severity]), rule.severity),
      );
      const footer = element(
        document,
        'footer',
        'erp-conflict-card__footer',
        element(
          document,
          'p',
          '',
          t('Rule'),
          ' ',
          element(document, 'code', '', rule.rule),
        ),
        badge(document, t(rule.fixLabel)),
      );
      cards.append(
        element(
          document,
          'article',
          'erp-conflict-card',
          header,
          element(
            document,
            'p',
            'erp-conflict-card__detail',
            t(rule.description),
          ),
          sampleChart(document, rule.kind, t),
          footer,
        ),
      );
    }
    catalog.append(element(document, 'section', '', heading, cards));
  }
  return catalog;
}

function groupItems(items: readonly ErpConflictPanelItem[]) {
  const groups = new Map<string, ErpConflictPanelItem[]>();
  for (const item of items) {
    const group = groups.get(item.conflict.orderNumber);
    if (group) group.push(item);
    else groups.set(item.conflict.orderNumber, [item]);
  }
  return groups;
}

export function mountErpConflictPanel(
  host: HTMLElement,
  options: ErpConflictPanelOptions,
) {
  const document = host.ownerDocument;
  const t: Translate = (message, values) =>
    defaultTranslate(options.translate?.(message, values) ?? message, values);
  const titleId = createControlId('erp-conflict-title');
  const descriptionId = createControlId('erp-conflict-description');
  const dialog = element(document, 'dialog', 'rv-dialog erp-conflict-dialog');
  dialog.setAttribute('aria-labelledby', titleId);
  dialog.setAttribute('aria-describedby', descriptionId);
  const title = element(document, 'h2', 'rv-dialog__title');
  title.id = titleId;
  const summary = element(document, 'p', 'erp-conflict-dialog__summary');
  summary.id = descriptionId;
  const count = badge(document, '0', 'blocking');
  const dismiss = createDialogCloseButton(
    document,
    t('Close conflicts panel'),
    close,
  );
  const filters = element(document, 'div', 'erp-conflict-filters');
  const catalogLegend = element(
    document,
    'div',
    'erp-conflict-catalog__legend',
    badge(document, t('Blocking'), 'blocking'),
    t('Can’t run as planned'),
    badge(document, t('Warning'), 'warning'),
    t('Runs, but at risk'),
    element(document, 'span', 'erp-conflict-catalog__clash'),
    t('Clash zone'),
  );
  const header = element(
    document,
    'header',
    'erp-conflict-dialog__header',
    element(
      document,
      'div',
      'erp-conflict-dialog__heading',
      title,
      count,
      dismiss,
    ),
    summary,
    filters,
    catalogLegend,
  );
  const results = element(
    document,
    'div',
    'rv-dialog__body erp-conflict-dialog__results',
  );
  const feedback = element(document, 'p', 'erp-conflict-dialog__feedback');
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  const actions = element(
    document,
    'footer',
    'rv-dialog__footer erp-conflict-dialog__actions',
  );
  dialog.append(
    element(
      document,
      'section',
      'rv-dialog__surface erp-conflict-dialog__surface',
      header,
      results,
      feedback,
      actions,
    ),
  );
  host.append(dialog);

  let mode: Mode = 'list';
  let filter: Filter = 'all';
  let items: readonly ErpConflictPanelItem[] = [];
  let batchIds: ReadonlySet<string> | undefined;
  let focusTarget: HTMLElement | undefined;
  let operationPending = false;
  let opening = 0;
  let destroyed = false;

  function command(
    label: string,
    action: () => void,
    variant: 'default' | 'ghost' | 'primary' = 'default',
  ) {
    const button = createDialogButton(document, label, action, variant);
    if (variant !== 'primary') button.classList.add('rv-btn-sm');
    return button;
  }

  function showFeedback(message: string, failed = false) {
    feedback.textContent = message;
    feedback.hidden = !message;
    feedback.dataset.failed = String(failed);
  }

  async function apply(action: () => ActionResult | Promise<ActionResult>) {
    if (operationPending || destroyed) return;
    const activeOpening = opening;
    operationPending = true;
    showFeedback(t('Applying updates…'));
    render();
    try {
      const result = await action();
      if (result === false) {
        if (opening === activeOpening)
          showFeedback(
            t(
              'The schedule changed. Review the current conflicts and try again.',
            ),
            true,
          );
      } else if (opening === activeOpening) {
        showFeedback(
          typeof result === 'string' ? result : t('Schedule updated.'),
        );
      }
    } catch {
      if (opening === activeOpening)
        showFeedback(t('The update could not be applied.'), true);
    } finally {
      operationPending = false;
      if (!destroyed && dialog.open) render();
    }
  }

  function renderFilter() {
    count.textContent = String(items.length);
    const labels = [
      ['all', 'All'],
      ['blocking', 'Blocking'],
      ['warning', 'Warning'],
    ] as const;
    const choices = labels.map(([value, label]) => {
      const amount =
        value === 'all'
          ? items.length
          : items.filter(({ conflict }) => conflict.severity === value).length;
      return {
        value,
        label: t('{label} {count}', { label: t(label), count: amount }),
        buttonAttributes: { 'data-control': `filter-${value}` },
      };
    });
    renderErpSegments(filters, {
      ariaLabel: t('Filter conflicts by severity'),
      value: filter,
      options: choices,
      onChange: (value) => {
        filter = value;
        render();
      },
    });
  }

  function renderItem(item: ErpConflictPanelItem) {
    const { conflict, canApplyFix, fixLabel } = item;
    const glyph = icon(document, samples[conflict.kind].icon);
    glyph.dataset.tone = conflict.severity;
    const rowActions = element(document, 'div', 'erp-conflict-card__actions');
    if (fixLabel && canApplyFix) {
      const fix = command(
        t(fixLabel),
        () => void apply(() => options.onApplyFix(conflict)),
      );
      fix.disabled = operationPending;
      fix.dataset.control = `fix-${conflict.id}`;
      rowActions.append(fix);
    }
    const inspect = command(
      t('Show on timeline'),
      () => {
        close(false);
        options.onInspect(conflict);
      },
      'ghost',
    );
    inspect.dataset.control = `inspect-${conflict.id}`;
    rowActions.append(inspect);
    return element(
      document,
      'article',
      'erp-conflict-card erp-conflict-card--issue',
      glyph,
      element(
        document,
        'div',
        'erp-conflict-card__content',
        element(
          document,
          'header',
          'erp-conflict-card__heading',
          element(document, 'h4', '', t(conflict.title)),
          badge(
            document,
            t(severityLabel[conflict.severity]),
            conflict.severity,
          ),
        ),
        element(document, 'p', 'erp-conflict-card__detail', conflict.detail),
        rowActions,
      ),
    );
  }

  function renderList() {
    renderFilter();
    const visible =
      filter === 'all'
        ? items
        : items.filter(({ conflict }) => conflict.severity === filter);
    const sections = [...groupItems(visible)].map(([key, group]) => {
      const heading = element(
        document,
        'h3',
        'erp-conflict-group__heading',
        element(document, 'code', '', key),
      );
      const name = group[0].groupName;
      if (name && name !== key)
        heading.append(element(document, 'span', '', name));
      return element(
        document,
        'section',
        'erp-conflict-group',
        heading,
        ...group.map(renderItem),
      );
    });
    results.replaceChildren(
      ...(sections.length
        ? sections
        : [
            element(
              document,
              'p',
              'erp-conflict-dialog__empty',
              t('No conflicts match this filter.'),
            ),
          ]),
    );
    const safe = items
      .filter(
        ({ conflict, canApplyFix }) =>
          batchIds?.has(conflict.id) ?? canApplyFix,
      )
      .map(({ conflict }) => conflict);
    const batch = command(
      safe.length === 1
        ? t('Apply 1 safe fix')
        : t('Apply {count} safe fixes', { count: safe.length }),
      () => {
        void apply(() => options.onApplySafeFixes(safe));
      },
      'primary',
    );
    batch.disabled = !safe.length || operationPending;
    batch.dataset.control = 'batch';
    const types = command(t('Conflict types'), () => openTypes(), 'ghost');
    types.dataset.control = 'types';
    actions.replaceChildren(
      command(t('Back to Gantt'), close, 'ghost'),
      types,
      batch,
    );
  }

  function render() {
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusKey = previousFocus?.dataset.control;
    const y = results.scrollTop;
    const isTypes = mode === 'types';
    dialog.dataset.mode = mode;
    count.hidden = isTypes;
    filters.hidden = isTypes;
    catalogLegend.hidden = !isTypes;
    title.textContent = t(isTypes ? 'Conflict types' : 'Conflicts');
    summary.textContent = isTypes
      ? t(
          '15 checks in 5 groups. Each shows how it looks on the timeline, the rule that finds it, and the quickest fix.',
        )
      : (options.releaseLabel ?? '');
    summary.hidden = !summary.textContent;
    if (isTypes) {
      results.replaceChildren(renderRuleCatalog(document, t));
      actions.replaceChildren(
        command(
          t('Back to conflicts'),
          () => {
            mode = 'list';
            render();
            results.scrollTop = 0;
            dismiss.focus();
          },
          'ghost',
        ),
      );
    } else {
      renderList();
    }
    results.scrollTop = y;
    if (focusKey) {
      const successor = [
        ...dialog.querySelectorAll<HTMLButtonElement>('[data-control]'),
      ].find(
        (button) => !button.disabled && button.dataset.control === focusKey,
      );
      (successor ?? dismiss).focus({ preventScroll: true });
    }
  }

  function reveal(nextMode: Mode, trigger?: HTMLElement) {
    if (destroyed) return;
    const alreadyOpen = dialog.open;
    if (!alreadyOpen) {
      opening++;
      const focused = document.activeElement;
      focusTarget =
        trigger ?? (focused instanceof HTMLElement ? focused : undefined);
      showFeedback('');
    }
    mode = nextMode;
    render();
    if (!alreadyOpen) dialog.showModal();
    results.scrollTop = 0;
    dismiss.focus();
  }

  function open(
    nextItems: readonly ErpConflictPanelItem[],
    trigger?: HTMLElement,
  ) {
    items = nextItems;
    filter = 'all';
    reveal('list', trigger);
  }

  function openTypes(trigger?: HTMLElement) {
    reveal('types', trigger);
  }

  function close(restoreFocus: boolean | MouseEvent = true) {
    if (!dialog.open) return;
    if (restoreFocus === false) focusTarget = undefined;
    dialog.close();
  }

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const target = focusTarget;
    focusTarget = undefined;
    if (target?.isConnected) target.focus({ preventScroll: true });
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });

  return {
    open,
    openTypes,
    close,
    update(
      nextItems: readonly ErpConflictPanelItem[],
      safeConflictIds?: readonly string[],
    ) {
      items = nextItems;
      batchIds = safeConflictIds && new Set(safeConflictIds);
      if (dialog.open && mode === 'list') render();
    },
    destroy() {
      destroyed = true;
      close(false);
      renderPreactInto(filters, null);
      dialog.remove();
    },
  };
}
