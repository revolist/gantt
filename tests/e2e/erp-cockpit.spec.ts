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
  await page.getByRole('button', { name: 'Board' }).click();
  await expect(
    page.getByRole('heading', { name: 'Active', exact: true }),
  ).toBeVisible();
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
