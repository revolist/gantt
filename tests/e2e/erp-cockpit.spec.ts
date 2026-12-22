import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/?use-case=industry-erp');
  await expect(page.locator('.gantt-bar').first()).toBeVisible({
    timeout: 20_000,
  });
});

test('centers Operation labels on initial load and after switching views', async ({
  page,
}) => {
  const grid = page.locator('revo-grid.erp-cockpit-gantt');
  async function expectAligned(name: string) {
    const cell = grid.locator(`[title="${name}"]`);
    await expect(cell).toBeVisible();
    await expect
      .poll(() =>
        cell.evaluate((element) => {
          const order = element
            .closest('.rgRow')
            ?.querySelector('.erp-work-order');
          if (!order) return Infinity;
          const walker = document.createTreeWalker(
            element,
            NodeFilter.SHOW_TEXT,
          );
          while (walker.nextNode()) {
            if (
              walker.currentNode.textContent?.trim() !==
              element.getAttribute('title')
            ) {
              continue;
            }
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode);
            const center = ({ top, height }: DOMRect) => top + height / 2;
            return Math.abs(
              center(range.getBoundingClientRect()) -
                center(order.getBoundingClientRect()),
            );
          }
          return Infinity;
        }),
      )
      .toBeLessThan(2);
  }

  for (const afterSwitch of [false, true]) {
    if (afterSwitch) {
      await page.getByRole('button', { name: 'Resource planning' }).click();
      await expect(grid.locator('.gantt-resource-load').first()).toBeVisible();
      await page.getByRole('button', { name: 'Task view' }).click();
    }
    await expectAligned('August production release');
    await expectAligned('Servo pump assembly · 24 units');
    await expectAligned('Release bearing and seal kits');
  }
});

test('inspects live conflicts and applies a schedule-safe repair', async ({
  page,
}) => {
  const trigger = page.getByRole('button', { name: 'Conflict tools' });
  await trigger.click();
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('button', { name: /^Blocking/ }).click();
  await expect(
    drawer.getByRole('button', { name: 'Show on timeline' }).first(),
  ).toBeVisible();
  await drawer.getByRole('button', { name: 'Conflict types' }).click();
  await expect(drawer.locator('.erp-conflict-card')).toHaveCount(15);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await drawer.getByRole('button', { name: 'Apply 1 safe fix' }).click();
  await expect(drawer.getByRole('status')).toHaveText('Applied 1 safe fix.');
  await expect(
    drawer.getByRole('button', { name: 'Apply 0 safe fixes' }),
  ).toBeDisabled();
  await drawer
    .getByRole('button', { name: 'Show on timeline' })
    .first()
    .click();
  await expect(drawer).toBeHidden();
});

test('shows live alternate views and creates a searchable order', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Resource planning' }).click();
  await expect(page.locator('.gantt-resource-load').first()).toBeVisible();
  const portraits = page.locator('.gantt-resource-name-avatar img');
  await expect
    .poll(() =>
      portraits.evaluateAll(
        (images) =>
          images.filter(
            (image) =>
              image instanceof HTMLImageElement && image.naturalWidth > 0,
          ).length,
      ),
    )
    .toBe(7);
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.getByRole('button', { name: 'Board' }).click();
  const board = page.locator('revo-grid.erp-cockpit-board.kanban-plugin');
  const heading = board
    .locator('.kanban-column-header')
    .getByText('Planned', { exact: true });
  await expect(heading).toBeVisible();
  const before = await heading.boundingBox();
  const cards = board.locator('revogr-viewport-scroll.rgCol .vertical-inner');
  await board.getByRole('button', { name: 'Factory acceptance test' }).hover();
  await page.mouse.wheel(0, 400);
  await expect
    .poll(() => cards.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  expect((await heading.boundingBox())?.y).toBe(before?.y);
  await board.getByRole('button', { name: 'Factory acceptance test' }).click();
  await expect(page.getByRole('button', { name: 'Task view' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Table' }).click();
  await expect(
    page.getByRole('columnheader', { name: 'Work center' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'New work order' }).click();
  const form = page.getByRole('dialog', { name: 'New work order' });
  await form.getByLabel('Work order name').fill('Replenish bearings');
  await form.getByLabel('Work order number').fill('WO-8450');
  await form.getByRole('button', { name: 'Create work order' }).click();
  await expect(form).toBeHidden();
  await page.getByRole('searchbox').fill('WO-8450');
  await expect(
    page
      .getByRole('gridcell', { name: 'Replenish bearings', exact: true })
      .and(page.locator('.gantt-task-name-cell')),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Months' }).click();
  await expect(page.getByRole('button', { name: 'Months' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Today' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('.erp-cockpit')).toHaveAttribute(
    'data-theme',
    'dark',
  );
});

test('shows only controls relevant to the selected view', async ({ page }) => {
  const days = page.getByRole('button', { name: 'Days', exact: true });
  const today = page.getByRole('button', { name: 'Today' });
  const settings = page.getByRole('combobox', { name: 'Timeline settings' });
  const conflicts = page.getByRole('button', { name: /^Conflicts/ });
  await expect(days).toBeVisible();
  await expect(today).toBeVisible();
  await expect(settings).toBeVisible();
  for (const name of ['Board', 'Table']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(days).toBeHidden();
    await expect(today).toBeHidden();
    await expect(settings).toBeHidden();
    await expect(conflicts).toBeVisible();
  }
  await page.getByRole('button', { name: 'Resource planning' }).click();
  await expect(days).toBeVisible();
  await expect(today).toBeVisible();
  await expect(settings).toBeHidden();
  await page.getByRole('button', { name: 'Task view' }).click();
  await expect(settings).toBeVisible();
});

test('restores the task hierarchy after leaving Resource planning', async ({
  page,
}) => {
  const grid = page.locator('revo-grid.erp-cockpit-gantt');
  const treeToggle = (name: string) =>
    grid
      .getByRole('button', { name, exact: true })
      .and(grid.locator('button[aria-expanded]'));
  const release = treeToggle('August production release');
  const order = treeToggle('Servo pump assembly · 24 units');
  const operation = grid.getByRole('row', {
    name: /^Release bearing and seal kits WO-8041/,
  });

  await expect(release).toHaveAttribute('aria-expanded', 'true');
  await expect(order).toHaveAttribute('aria-expanded', 'true');
  await expect(operation).toBeVisible();
  await order.click();
  await expect(order).toHaveAttribute('aria-expanded', 'false');
  await expect(operation).toBeHidden();

  for (const viaTable of [false, true]) {
    await page.getByRole('button', { name: 'Resource planning' }).click();
    await expect(grid.locator('.gantt-resource-load').first()).toBeVisible();
    if (viaTable) {
      await page.getByRole('button', { name: 'Table', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Task view' }).click();

    await expect(release).toHaveAttribute('aria-expanded', 'true');
    await expect(order).toHaveAttribute('aria-expanded', 'false');
    await expect(operation).toBeHidden();
  }
  await order.click();
  await expect(order).toHaveAttribute('aria-expanded', 'true');
  await expect(operation).toBeVisible();
});

test('opens a Table operation with one Gantt cell selected', async ({
  page,
}) => {
  const operation = 'Factory acceptance test';
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await page.getByRole('button', { name: operation, exact: true }).click();
  const grid = page.locator('revo-grid');
  await expect
    .poll(() =>
      grid.evaluate(async (element, name) => {
        const grid = element as HTMLRevoGridElement;
        const visible = await grid.getVisibleSource();
        const rowIndex = visible.findIndex((row) => row.name === name);
        const selection = await grid.getSelectedRange();
        return (
          rowIndex > 0 &&
          selection?.x === 0 &&
          selection.x1 === 0 &&
          selection.y === rowIndex &&
          selection.y1 === rowIndex
        );
      }, operation),
    )
    .toBe(true);
});

test('uses native conflict markers, tooltips, and task-specific findings', async ({
  page,
}) => {
  const badge = page.getByRole('button', {
    name: 'Schedule conflicts for Machine pump housings (2)',
  });
  await expect(badge).toBeVisible();
  await badge.hover();
  await expect(
    page.getByRole('tooltip').filter({ hasText: 'People or skill gap' }),
  ).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(1);
  await page.mouse.move(8, 8);
  await badge.focus();
  await expect(
    page.getByRole('tooltip').filter({ hasText: 'People or skill gap' }),
  ).toBeVisible();
  await badge.click();
  const drawer = page.getByRole('dialog', { name: 'Schedule conflicts' });
  await expect(drawer.getByText('People or skill gap')).toBeVisible();
  await expect(drawer.getByText('Machine or tool down')).toBeVisible();
  await expect(drawer.locator('article')).toHaveCount(2);
});

test('native conflict drawer starts populated and applies safe fixes', async ({
  page,
}) => {
  const trigger = page.getByRole('button', { name: 'Conflicts 25' });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: 'Schedule conflicts' });
  await expect(drawer.locator('article')).toHaveCount(25);
  await expect(
    drawer.getByText('Supplier hold', { exact: true }),
  ).toBeVisible();
  await drawer.getByRole('button', { name: 'Reschedule safely' }).click();
  await expect(drawer.locator('article')).toHaveCount(24);
  await drawer.getByRole('button', { name: 'Close conflicts' }).click();
  await expect(
    page.getByRole('button', { name: 'Conflicts 24' }),
  ).toBeVisible();
});

test('native conflict drawer remains usable in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('button', { name: 'Conflicts 25' }).click();
  const drawer = page.getByRole('dialog', { name: 'Schedule conflicts' });
  await expect(drawer.locator('article')).toHaveCount(25);
  await expect(
    drawer.getByText('Supplier hold', { exact: true }),
  ).toBeVisible();
  await drawer.getByRole('button', { name: 'Close conflicts' }).click();
  await expect(drawer).toBeHidden();
});

test('opens native conflicts from the board and shows a task on the timeline', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Board', exact: true }).click();
  await page.getByRole('button', { name: 'Conflicts 25' }).click();
  const drawer = page.getByRole('dialog', { name: 'Schedule conflicts' });
  await expect(drawer.locator('article')).toHaveCount(25);
  await drawer
    .getByRole('button', { name: 'Show on timeline' })
    .first()
    .click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole('button', { name: 'Task view' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('revo-grid.erp-cockpit-gantt')).toBeVisible();
});

test('dragging a Board card updates Gantt and a rejected move stays put', async ({
  page,
}) => {
  const operation = 'Factory acceptance test';
  await page.getByRole('button', { name: 'Board', exact: true }).click();
  const board = page.locator('revo-grid.erp-cockpit-board');
  const gantt = page.locator('revo-grid.erp-cockpit-gantt');
  const card = board.locator('[data-kanban-card-id="wo-8042-fat"]');
  const currentLane = () =>
    card.evaluate((element) =>
      element
        .closest('[data-kanban-column-prop]')
        ?.getAttribute('data-kanban-column-prop'),
    );
  async function dragTo(taskId: string) {
    const target = board.locator(`[data-kanban-card-id="${taskId}"]`);
    const [start, end] = await Promise.all([
      card.boundingBox(),
      target.boundingBox(),
    ]);
    if (!start || !end) throw new Error('Kanban drag target is missing');
    await page.mouse.move(
      start.x + start.width - 12,
      start.y + start.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + end.height - 4, {
      steps: 15,
    });
    await page.mouse.up();
  }
  await expect.poll(currentLane).toBe('planned');
  await dragTo('wo-8041-machine');
  await expect.poll(currentLane).toBe('active');

  await gantt.evaluate((element) => {
    element.addEventListener(
      'gantt-before-task-change',
      (event) => event.preventDefault(),
      {
        once: true,
      },
    );
  });
  await dragTo('wo-8041-assembly');
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'The task status could not be updated.' }),
  ).toBeVisible();
  await expect.poll(currentLane).toBe('active');

  await card.getByRole('button', { name: operation }).click();
  const row = gantt.getByRole('row', {
    name: /^Factory acceptance test WO-8042 Test bay/,
  });
  await expect(row).toContainText('Active');
});

test('saving Gantt workflow status moves the same card between Board lanes', async ({
  page,
}) => {
  const operation = 'Machine pump housings';
  const gantt = page.locator('revo-grid.erp-cockpit-gantt');
  const board = page.locator('revo-grid.erp-cockpit-board');
  const card = board.locator('[data-kanban-card-id="wo-8041-machine"]');
  const currentLane = () =>
    card.evaluate((element) =>
      element
        .closest('[data-kanban-column-prop]')
        ?.getAttribute('data-kanban-column-prop'),
    );
  const showBoard = () =>
    page.getByRole('button', { name: 'Board', exact: true }).click();

  await showBoard();
  await expect.poll(currentLane).toBe('active');

  for (const [status, lane] of [
    ['Blocked', 'hold'],
    ['Done', 'done'],
    ['Not Started', 'planned'],
    ['In Progress', 'active'],
  ]) {
    await page.getByRole('button', { name: 'Task view', exact: true }).click();
    await gantt
      .getByRole('button', { name: operation, exact: true })
      .dblclick();
    const editor = page.getByRole('dialog', { name: operation });
    await editor.getByRole('combobox', { name: 'Workflow Status' }).click();
    await page
      .getByRole('listbox', { name: 'Workflow Status' })
      .getByRole('option', { name: status, exact: true })
      .click();
    await editor.getByRole('button', { name: 'Save changes' }).click();
    await expect(editor).toBeHidden();
    await showBoard();
    await expect.poll(currentLane).toBe(lane);
  }
  await expect(card).toHaveCount(1);
});

test('keeps package conflicts together and the status line behind task bars', async ({
  page,
}) => {
  const grid = page.locator('revo-grid.erp-cockpit-gantt');
  const marker = grid.locator('[data-gantt-conflict-task="wo-8041-coating"]');
  await expect(marker).toBeVisible();
  await expect(grid.locator('.erp-timeline-markers')).toHaveCount(0);
  const layer = await grid.evaluate((element) => {
    const line = element.querySelector('.gantt-background__project-line')!;
    const bar = element.querySelector(
      '[data-gantt-task-id="wo-8041-coating"]',
    )!;
    const lineRect = line.getBoundingClientRect();
    const barRect = bar.getBoundingClientRect();
    const root = element.querySelector(
      '.gantt-timeline-background-layer-root',
    )!;
    const canvas = element.querySelector(
      'revogr-viewport-scroll.colPinEnd .content-wrapper',
    )!;
    return {
      intersects: lineRect.left > barRect.left && lineRect.left < barRect.right,
      lineLayer: Number(getComputedStyle(root).zIndex),
      canvasLayer: Number(getComputedStyle(canvas).zIndex),
    };
  });
  expect(layer.intersects).toBe(true);
  expect(layer.lineLayer).toBeLessThan(layer.canvasLayer);
  const findings = await grid.evaluate(async (element) => {
    const plugins = await (element as HTMLRevoGridElement).getPlugins();
    const gantt = plugins.find((plugin) => 'getConflicts' in plugin) as {
      getConflicts(): Array<{ schedulerConflict?: unknown; title: string }>;
    };
    return gantt.getConflicts().map(({ schedulerConflict, title }) => ({
      native: !!schedulerConflict,
      title,
    }));
  });
  expect(findings.some(({ native }) => native)).toBe(true);
  expect(findings.some(({ title }) => title === 'Slip vs baseline')).toBe(true);
  await marker.click();
  const drawer = page.getByRole('dialog', { name: 'Schedule conflicts' });
  await expect(drawer.getByText('Slip vs baseline')).toBeVisible();
  await drawer.getByRole('button', { name: 'Close conflicts' }).click();
  await page.getByRole('button', { name: 'Exclude conflicts' }).click();
  await expect
    .poll(async () =>
      grid.evaluate(async (element) => {
        const rows = await (element as HTMLRevoGridElement).getVisibleSource();
        return rows.some(({ id }) => id === 'wo-8041-materials');
      }),
    )
    .toBe(false);
});

test('keeps an empty week after the latest ERP task', async ({ page }) => {
  const grid = page.locator('revo-grid.erp-cockpit-gantt');
  await expect
    .poll(() =>
      grid.evaluate(async (element) => {
        const plugins = await (element as HTMLRevoGridElement).getPlugins();
        const gantt = plugins.find(
          (plugin) => 'scrollToTimelineDate' in plugin,
        ) as {
          scrollToTimelineDate(date: string): Promise<boolean>;
          getVisibleRange(): { endDate: string } | null;
        };
        const reached = await gantt.scrollToTimelineDate('2026-10-07');
        return (
          reached && (gantt.getVisibleRange()?.endDate ?? '') >= '2026-10-07'
        );
      }),
    )
    .toBe(true);
});

test('labels the conflict filter and follows the host theme without a theme switch', async ({
  page,
}) => {
  const filter = page.getByRole('button', { name: 'Exclude conflicts' });
  await expect(filter).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Toggle dark mode' }),
  ).toHaveCount(0);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('.erp-cockpit')).toHaveAttribute(
    'data-theme',
    'dark',
  );
});

test('excludes conflict tasks across timeline, table and board and restores them', async ({
  page,
}) => {
  const filter = page.getByRole('button', { name: 'Exclude conflicts' });
  const grid = page.locator('revo-grid.erp-cockpit-gantt');
  const rowIds = () =>
    grid.evaluate(async (element) =>
      (await (element as HTMLRevoGridElement).getVisibleSource()).map(
        ({ id }) => id,
      ),
    );
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(rowIds).not.toContain('wo-8041-materials');
  await expect.poll(rowIds).toContain('wo-8042-cabinet');
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: 'Release bearing and seal kits' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('cell', { name: 'Fabricate cabinet enclosures' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Board', exact: true }).click();
  await expect(
    page.locator('[data-kanban-card-id="wo-8041-materials"]'),
  ).toHaveCount(0);
  await expect(
    page.locator('[data-kanban-card-id="wo-8042-cabinet"]'),
  ).toBeVisible();
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'false');
  await expect(
    page.locator('[data-kanban-card-id="wo-8041-materials"]'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Task view', exact: true }).click();
  await expect.poll(rowIds).toContain('wo-8041-materials');
});
