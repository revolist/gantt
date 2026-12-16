import { createControl } from '@revolist/ui';
import type { ErpCockpitRow } from './erp-diagnostics';
import type { GanttPlugin } from '@revolist/gantt';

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

export function timelineSwitch(
  text: string,
  checked: boolean,
  update: (value: boolean) => void,
) {
  const label = element('label', 'rv-switch-label erp-cockpit-switch');
  const input = createControl(document, 'input', {
    type: 'checkbox',
    role: 'switch',
    class: 'rv-switch-input',
  });
  input.checked = checked;
  input.addEventListener('change', () => update(input.checked));
  const track = element('span', 'rv-switch-track');
  track.setAttribute('aria-hidden', 'true');
  track.append(element('span', 'rv-switch-thumb'));
  label.append(input, track, document.createTextNode(text));
  return label;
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
      row.statusLabel,
      row.startDate,
      row.endDate,
    ]) {
      record.insertCell().textContent = String(value ?? '—');
    }
  }
  return table;
}

const lanes = [
  { title: 'Planned', states: ['not-started'] },
  { title: 'Active', states: ['in-progress'] },
  { title: 'Hold', states: ['blocked'] },
  { title: 'Done', states: ['done'] },
];

export function renderErpBoard(
  rows: readonly ErpCockpitRow[],
  t: ErpTranslate,
  inspect: (id: string) => void,
) {
  const board = element('div', 'erp-cockpit-board');
  const operations = rows.filter(({ type }) => type !== 'summary');
  for (const lane of lanes) {
    const column = element('section', 'erp-cockpit-board-lane');
    column.append(element('h3', '', t(lane.title)));
    const items = operations.filter(({ workflowStatus }) =>
      lane.states.includes(String(workflowStatus ?? 'not-started')),
    );
    for (const row of items) {
      const card = element('article', 'erp-cockpit-board-card');
      card.append(
        button(row.name, () => inspect(String(row.id)), 'rv-btn-link'),
        element(
          'small',
          '',
          [row.orderNumber, row.workCenter].filter(Boolean).join(' · '),
        ),
      );
      column.append(card);
    }
    if (!items.length) column.append(element('p', '', t('No operations')));
    board.append(column);
  }
  return board;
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
