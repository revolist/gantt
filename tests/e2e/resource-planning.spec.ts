import { expect, test } from '@playwright/test';

test('keeps the capacity grid and legend fitted to the workspace', async ({
  page,
}) => {
  await page.goto('/?use-case=industry-resource-planning');
  const heatmap = page.getByLabel('Resource capacity heatmap');
  const legend = heatmap.getByText('Partly booked', { exact: true });
  await expect(heatmap.getByText('Team total', { exact: true })).toBeVisible();
  await expect(legend).toBeInViewport();

  const expectGridAndLegendToFillWorkspace = () =>
    expect
      .poll(() =>
        heatmap.evaluate((panel) => {
          const workspace = panel.parentElement!;
          const grid = panel.querySelector('revo-grid')!;
          const footer = panel.querySelector('footer')!;
          const workspaceBottom =
            workspace.getBoundingClientRect().top +
            workspace.clientTop +
            workspace.clientHeight;
          const footerBounds = footer.getBoundingClientRect();
          return Math.max(
            Math.abs(footerBounds.top - grid.getBoundingClientRect().bottom),
            Math.abs(workspaceBottom - footerBounds.bottom),
          );
        }),
      )
      .toBeLessThan(1);

  await expectGridAndLegendToFillWorkspace();

  await page.setViewportSize({ width: 390, height: 640 });
  await expectGridAndLegendToFillWorkspace();
  await expect(legend).toBeInViewport();

  await page.getByRole('combobox', { name: 'Filter by role' }).click();
  await page
    .getByRole('option', { name: 'Shared validation facility' })
    .click();
  await expect(heatmap.getByText('Test Lab A', { exact: true })).toBeVisible();
  await expectGridAndLegendToFillWorkspace();

  await page.getByRole('button', { name: 'Auto-level' }).click();
  await expect(page.getByRole('status')).toContainText(/[1-9]\d* tasks moved/);
  await expectGridAndLegendToFillWorkspace();
  await expect(legend).toBeInViewport();
});

test('explores and levels the resource schedule', async ({ page }) => {
  await page.goto('/?use-case=industry-resource-planning');
  const heatmap = page.getByLabel('Resource capacity heatmap');
  await expect(heatmap.getByText('Test Lab A', { exact: true })).toBeVisible();
  await expect(heatmap.getByText('Team total', { exact: true })).toBeVisible();
  const portraits = heatmap.locator(
    'img[src*=".webp"], img[src^="data:image/webp"]',
  );
  await expect(portraits).toHaveCount(9);
  await expect
    .poll(() =>
      portraits.evaluateAll((images) =>
        images.every(
          (image) =>
            image instanceof HTMLImageElement &&
            image.complete &&
            image.naturalWidth > 0,
        ),
      ),
    )
    .toBe(true);
  await expect(
    heatmap.getByTitle('14 h booked of 8 h capacity').first(),
  ).toHaveText('175%');

  await page.getByRole('button', { name: 'Next period' }).click();
  await expect(heatmap.getByText('Mon 12')).toBeVisible();
  await page.getByRole('button', { name: 'Previous period' }).click();
  await page.getByRole('radio', { name: 'Week', exact: true }).click();
  await expect(heatmap.getByText('28 Sept – 4 Oct')).toBeVisible();
  await page.getByRole('radio', { name: 'Month', exact: true }).click();
  await expect(heatmap.getByText('Sept 2026')).toBeVisible();
  await page.getByRole('radio', { name: 'Day', exact: true }).click();

  await page.getByRole('combobox', { name: 'Filter by role' }).click();
  await page
    .getByRole('option', { name: 'Shared validation facility' })
    .click();
  await expect(heatmap.getByText('Elena Costa')).toHaveCount(0);
  await expect(heatmap.getByText('Test Lab A', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Auto-level' }).click();
  await expect(page.getByRole('status')).toContainText(/[1-9]\d* tasks moved/);
  await page.getByRole('tab', { name: 'Tasks' }).click();
  const schedule = page.locator('revo-grid:visible');
  await expect(schedule.locator('.gantt-bar').first()).toBeVisible();
  await expect
    .poll(() =>
      schedule.evaluate((grid) => grid.gantt?.scheduling?.resourceLeveling),
    )
    .toBe('auto');
  await page.getByRole('tab', { name: 'Resources' }).click();
  await expect(heatmap.getByText('Elena Costa')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo leveling' }).click();
  await expect(page.getByRole('status')).toBeHidden();
  await expect(
    heatmap.getByTitle('14 h booked of 8 h capacity').first(),
  ).toHaveText('175%');
});

test('keeps booking colors visible when a resource row is selected', async ({
  page,
}) => {
  await page.goto('/?use-case=industry-resource-planning');
  const heatmap = page.getByLabel('Resource capacity heatmap');

  for (const [resource, id, cells] of [
    ['Julian Park', 'qa-lead', ['Mon 28', 'Sat 3', 'Tue 6']],
    ['Test Lab A', 'test-lab-a', ['Mon 28']],
  ] as const) {
    const bookings = cells.map((day) =>
      heatmap.getByRole('gridcell', {
        name: new RegExp(`^${resource}, ${day},`),
      }),
    );
    for (const booking of bookings) await expect(booking).toBeVisible();

    const backgrounds = await Promise.all(
      bookings.map((booking) =>
        booking.evaluate((cell) => getComputedStyle(cell).backgroundColor),
      ),
    );
    await heatmap
      .getByRole('gridcell', { name: new RegExp(`^${resource} `) })
      .click();
    await expect
      .poll(() =>
        heatmap
          .locator('revo-grid')
          .evaluate(async (grid) => (await grid.getFocused())?.model?.id),
      )
      .toBe(id);
    for (const [index, booking] of bookings.entries()) {
      await expect(booking).toHaveCSS('background-color', backgrounds[index]);
    }
  }
});
