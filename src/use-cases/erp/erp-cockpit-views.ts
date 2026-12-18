import { controlAttributes, createControl } from '@revolist/ui';
import {
  BEFORE_KANBAN_CARD_MOVE_EVENT,
  KANBAN_CARD_MOVE_EVENT,
  KanbanPlugin,
  type KanbanConfig,
} from '@revolist/kanban';
import '@revolist/kanban/styles.css';
import gripIcon from '@fortawesome/fontawesome-free/svgs/solid/grip-vertical.svg?url';
import { renderPreactInto } from '@revolist/ui/preact-mount';
import {
  SegmentedSwitch,
  type SegmentedSwitchProps,
} from '@revolist/ui/segmented-switch/index';
import { h } from 'preact';
import type { ErpCockpitRow } from './erp-diagnostics';
import type { GanttPlugin, TaskWorkflowStatus } from '@revolist/gantt';
import { erpOperationState } from './erp-timeline';

export type ErpTranslate = (text: string) => string;

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const result = document.createElement(tag);
  result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

export function button(text: string, action: () => void, variant = '') {
  const control = createControl(document, 'button', {
    type: 'button',
    class: variant,
  });
  control.textContent = text;
  control.addEventListener('click', action);
  return control;
}

export function renderErpSegments<T extends string>(
  host: HTMLElement,
  props: SegmentedSwitchProps<T>,
) {
  renderPreactInto(host, h(SegmentedSwitch<T>, { ...props, role: 'group' }));
}

export function renderErpTable(
  rows: readonly ErpCockpitRow[],
  t: ErpTranslate,
  inspect: (id: string) => void,
) {
  const table = element('table', 'erp-cockpit-table');
  const head = table.createTHead().insertRow();
  for (const label of [
    'Operation',
    'Order',
    'Work center',
    'State',
    'Start',
    'Finish',
  ]) {
    const cell = element('th', '', t(label));
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const record = body.insertRow();
    record
      .insertCell()
      .append(button(row.name, () => inspect(String(row.id)), 'rv-btn-link'));
    for (const value of [
      row.orderNumber,
      row.workCenter,
      erpOperationState({ ...row, taskKind: row.type })[1],
      row.startDate,
      row.endDate,
    ]) {
      record.insertCell().textContent = String(value ?? '—');
    }
  }
  return table;
}

const lanes = [
  { id: 'planned', title: 'Planned', workflowStatus: 'not-started' },
  { id: 'active', title: 'Active', workflowStatus: 'in-progress' },
  { id: 'hold', title: 'Hold', workflowStatus: 'blocked' },
  { id: 'done', title: 'Done', workflowStatus: 'done' },
] as const;

export function erpBoardSource(rows: readonly ErpCockpitRow[]) {
  return rows
    .filter(({ type }) => type !== 'summary')
    .map((row, order) => ({
      id: String(row.id),
      name: row.name,
      status:
        lanes.find(
          ({ workflowStatus }) => workflowStatus === row.workflowStatus,
        )?.id ?? 'planned',
      order,
      description: [row.orderNumber, row.workCenter]
        .filter(Boolean)
        .join(' · '),
    }));
}

export function mountErpBoard(
  host: HTMLElement,
  theme: string,
  t: ErpTranslate,
  inspect: (id: string) => void,
  moveTasks: (ids: readonly string[], status: TaskWorkflowStatus) => boolean,
) {
  type BoardCard = ReturnType<typeof erpBoardSource>[number];
  const grid = element('revo-grid', 'erp-cockpit-board');
  const config: KanbanConfig<BoardCard> = {
    addCard: false,
    contextMenu: false,
    swimlaneColumn: false,
    card: { titleField: 'name', descriptionField: 'description' },
    cardRowHeight: 84,
    customization: {
      cardContent: (h, { card }) =>
        h('div', { class: 'erp-cockpit-board-card' }, [
          h(
            'button',
            {
              ...controlAttributes('button', {
                type: 'button',
                class: 'rv-btn-link',
              }),
              onClick: (event: MouseEvent) => {
                event.stopPropagation();
                inspect(card.id);
              },
            },
            card.name,
          ),
          h('img', {
            class: 'erp-cockpit-board-grip',
            src: gripIcon,
            alt: '',
            draggable: false,
            'aria-hidden': 'true',
          }),
          h('small', {}, card.description),
        ]),
    },
  };
  const events = new AbortController();
  const orderByCardId = new Map<string, number>();
  grid.addEventListener(
    BEFORE_KANBAN_CARD_MOVE_EVENT,
    (event) => {
      const { cardIds, previousLocations, target } = event.detail;
      const lane = lanes.find(({ id }) => id === target.columnProp);
      if (!lane) {
        event.preventDefault();
        return;
      }
      const ids = cardIds
        .filter((_, index) => previousLocations[index]?.columnProp !== lane.id)
        .map(String);
      if (ids.length && !moveTasks(ids, lane.workflowStatus))
        event.preventDefault();
    },
    { signal: events.signal },
  );
  grid.addEventListener(
    KANBAN_CARD_MOVE_EVENT,
    (event) => {
      for (const { id, order } of event.detail.changedCards) {
        if (typeof id === 'string' && typeof order === 'number')
          orderByCardId.set(id, order);
      }
    },
    { signal: events.signal },
  );
  grid.theme = theme;
  grid.hideAttribution = true;
  grid.plugins = [KanbanPlugin];
  let columnWidth = 0;
  function fitColumns() {
    if (!host.clientWidth) return;
    const width = Math.max(190, Math.floor(host.clientWidth / lanes.length));
    if (columnWidth === width) return;
    columnWidth = width;
    grid.kanban = {
      ...config,
      columns: lanes.map(({ id, title }) => ({
        prop: id,
        name: t(title),
        size: width,
      })),
    };
  }
  fitColumns();
  host.append(grid);
  const resize = new ResizeObserver(fitColumns);
  resize.observe(host);
  return {
    grid,
    setRows(rows: readonly ErpCockpitRow[]) {
      grid.source = erpBoardSource(rows).map((card) => ({
        ...card,
        order: orderByCardId.get(card.id) ?? card.order,
      }));
    },
    destroy() {
      events.abort();
      resize.disconnect();
    },
  };
}

export function mountNewOrderDialog(
  host: HTMLElement,
  t: ErpTranslate,
  plugin: () => GanttPlugin | undefined,
  added: () => void,
) {
  const dialog = element('dialog', 'rv-dialog');
  dialog.setAttribute('aria-label', t('New work order'));
  const form = element('form', 'rv-dialog__surface erp-cockpit-order-form');
  const label = element('label', '', t('Work order name'));
  const name = createControl(document, 'input', {
    required: true,
    maxlength: 100,
    type: 'text',
  });
  label.append(name);
  const numberLabel = element('label', '', t('Work order number'));
  const number = createControl(document, 'input', {
    required: true,
    maxlength: 30,
    type: 'text',
  });
  numberLabel.append(number);
  const feedback = element('p', 'erp-cockpit-announcement');
  feedback.setAttribute('role', 'status');
  const footer = element('footer', 'rv-dialog__footer');
  const submit = createControl(document, 'button', {
    class: 'rv-btn-primary',
    type: 'submit',
  });
  submit.textContent = t('Create work order');
  footer.append(
    button(t('Cancel'), () => dialog.close(), 'rv-btn-ghost'),
    submit,
  );
  form.append(
    element('h2', '', t('New work order')),
    label,
    numberLabel,
    feedback,
    footer,
  );
  dialog.append(form);
  host.append(dialog);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const gantt = plugin();
    const orderNumber = number.value.trim();
    const orderName = name.value.trim();
    const duplicate = gantt
      ?.getTaskSourceRows()
      .some((row) => row.orderNumber === orderNumber);
    if (!orderName || !orderNumber || duplicate) {
      number.setCustomValidity(
        t(
          duplicate
            ? 'This work order number already exists.'
            : 'Enter a work order name and number.',
        ),
      );
      number.reportValidity();
      return;
    }
    const created = gantt?.createTask({
      parentId: 'erp-release',
      type: 'summary',
      name: orderName,
      initialValues: {
        orderNumber,
        statusLabel: 'Planned',
        workflowStatus: 'not-started',
        tags: [orderNumber],
      },
      openEditor: false,
    });
    if (created) {
      dialog.close();
      added();
    } else {
      feedback.textContent = t('The work order could not be created.');
    }
  });
  form.addEventListener('input', () => number.setCustomValidity(''));
  return {
    open() {
      form.reset();
      number.setCustomValidity('');
      feedback.textContent = '';
      dialog.showModal();
    },
    destroy() {
      dialog.remove();
    },
  };
}
