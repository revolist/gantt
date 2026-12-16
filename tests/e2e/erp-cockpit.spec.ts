import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/?use-case=industry-erp');
  await expect(page.locator('.gantt-bar').first()).toBeVisible({
    timeout: 20_000,
  });
});

test('inspects live conflicts and applies a schedule-safe repair', async ({
  page,
}) => {
  const trigger = page.getByRole('button', { name: /^Conflicts/ });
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
    .toBe(4);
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
  await page.getByRole('button', { name: 'Toggle dark mode' }).click();
  await expect(page.locator('.erp-cockpit')).toHaveAttribute(
    'data-theme',
    'dark',
  );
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

test('shows canvas conflict details on hover and keyboard focus', async ({
  page,
}) => {
  const badge = page.getByLabel(/schedule findings for Machine pump housings/);
  const detail = await badge.getAttribute('data-tooltip');
  expect(detail).toBeTruthy();
  await badge.hover();
  const tooltip = page
    .getByRole('tooltip')
    .filter({ hasText: detail!.split('\n')[0] });
  await expect(tooltip).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(1);
  await page.mouse.move(8, 8);
  await expect(tooltip).toBeHidden();
  await badge.focus();
  await expect(tooltip).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(1);
});
