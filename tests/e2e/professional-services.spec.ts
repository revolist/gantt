import { expect, test } from '@playwright/test';
import type { GanttPlugin } from '@revolist/gantt';

test('client delivery plan toggles overlays and navigates to the report date', async ({
  page,
}) => {
  await page.goto('./?use-case=industry-professional-services');
  await expect(
    page.getByRole('heading', { name: 'Client delivery plan' }),
  ).toBeVisible();
  await expect(
    page.getByText('Helio consulting studio', { exact: true }),
  ).toHaveCount(0);
  const grid = page.locator('revo-grid');
  await expect(grid.locator('.gantt-bar').first()).toBeVisible();
  await expect(
    page.getByText('18 tasks · 9 dependencies · working calendar Mon–Fri'),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1040 });
  const lastTask = grid
    .getByText('Senior consultant capacity review', { exact: true })
    .first();
  await expect(lastTask).toBeInViewport();
  const baseline = page.getByRole('button', { name: 'Baseline' });
  await expect(baseline).toHaveAttribute('aria-pressed', 'true');
  await expect(grid.locator('.gantt-baseline:visible').first()).toBeVisible();
  const portfolioTrack = grid.locator('.helio-summary-track').first();
  const firstGridRow = grid.locator('.rgRow').first();
  const baselineRowHeight = (await firstGridRow.boundingBox())!.height;
  const approvedWidth = (await portfolioTrack.boundingBox())!.width;
  await baseline.click();
  await expect(grid.locator('.gantt-baseline')).toHaveCount(0);
  await expect
    .poll(async () => (await firstGridRow.boundingBox())?.height)
    .toBe(baselineRowHeight);
  expect((await portfolioTrack.boundingBox())!.width).toBeLessThan(
    approvedWidth,
  );
  await expect(lastTask).toBeInViewport();
  await baseline.click();
  await expect(grid.locator('.gantt-baseline:visible').first()).toBeVisible();

  const critical = page.getByRole('button', { name: 'Critical path' });
  const criticalBar = grid.locator('.gantt-bar--critical').first();
  await expect(criticalBar).toBeVisible();
  await critical.click();
  await expect(critical).toHaveAttribute('aria-pressed', 'false');
  await expect(criticalBar).toHaveCount(0);
  await critical.click();
  await expect(critical).toHaveAttribute('aria-pressed', 'true');
  await expect(criticalBar).toBeVisible();

  const scheduleLegend = page.getByRole('list', { name: 'Schedule legend' });
  await expect(scheduleLegend.getByRole('listitem')).toHaveCount(5);
  await expect(scheduleLegend.locator('.helio-legend-progress i')).toHaveCSS(
    'background-image',
    /linear-gradient/,
  );
  await expect(scheduleLegend.locator('.helio-legend-milestone i')).toHaveCSS(
    'transform',
    /matrix/,
  );
  await expect(scheduleLegend.locator('.helio-legend-deadline i')).toHaveCSS(
    'height',
    '12px',
  );
  await expect(scheduleLegend.locator('.helio-legend-handoff i')).toHaveCSS(
    'clip-path',
    /polygon/,
  );
  await expect(scheduleLegend.locator('.helio-legend-baseline i')).toHaveCSS(
    'height',
    '4px',
  );
  await page.getByRole('radio', { name: 'Day', exact: true }).click();
  await expect(
    page.getByRole('radio', { name: 'Day', exact: true }),
  ).toBeChecked();
  await page.getByRole('button', { name: 'Today' }).click();
  await expect(grid.locator('.gantt-header-flag-cap__label')).toHaveText(
    '8 Sep',
  );
  await page.getByRole('radio', { name: 'Month', exact: true }).click();
  await expect(grid.getByText('September', { exact: true })).toBeVisible();
  await grid.evaluate(async (element: HTMLRevoGridElement) => {
    const gantt = (await element.getPlugins()).find(
      (plugin) => 'scrollToTimelineDate' in plugin,
    ) as { scrollToTimelineDate(date: string): Promise<boolean> } | undefined;
    await gantt?.scrollToTimelineDate('2027-07-01');
  });
  await expect(grid.getByText('2027', { exact: true })).toHaveCount(1);
  await expect(grid.getByText('July', { exact: true })).toBeInViewport();
});

test('resource heatmap drills into overbooked and free days and retains task overlay controls', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./?use-case=industry-professional-services');
  await expect(page.locator('.gantt-bar').first()).toBeVisible();
  await page.getByRole('button', { name: 'Baseline' }).click();
  const taskPortrait = await page
    .locator('.helio-owner[title="Amelia Grant"] img')
    .first()
    .getAttribute('src');
  const conflictLabel = page.locator('.gantt-bar__label--conflict');
  await expect(conflictLabel.locator('.rv-badge')).toHaveText(
    'Amelia 150% · 1 day past deadline',
  );
  await expect(conflictLabel).toHaveCSS('pointer-events', 'none');
  await page.getByRole('button', { name: '1 capacity conflict' }).click();
  await expect(page.getByRole('tab', { name: 'Resources' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    page.getByText('150% booked · 12 h of 8 h · 4 h over'),
  ).toBeVisible();
  await expect(
    page.getByText('Platform and backlog design · Solution assurance'),
  ).toBeVisible();
  await expect(page.getByText('UAT readiness workshop · Owner')).toBeVisible();
  const capacityGrid = page.locator('revo-grid.helio-capacity-grid');
  await expect(
    page.getByRole('list', { name: 'Resource capacity' }),
  ).toBeVisible();
  const weekHeader = capacityGrid
    .getByText('Week of 31 Aug', { exact: true })
    .locator('xpath=ancestor::*[@role="columnheader"][1]');
  const weekEnd = capacityGrid
    .locator('revogr-header .helio-week-divider')
    .first();
  const topBounds = (await weekHeader.boundingBox())!;
  const bottomBounds = (await weekEnd.boundingBox())!;
  expect(topBounds.x + topBounds.width).toBeCloseTo(
    bottomBounds.x + bottomBounds.width,
  );
  expect(topBounds.y + topBounds.height).toBeCloseTo(bottomBounds.y);
  await expect(weekHeader).toHaveCSS('box-shadow', /-1px 0px 0px 0px inset/);
  await expect(weekEnd).toHaveCSS('box-shadow', /-1px 0px 0px 0px inset/);
  const consultantPortraits = capacityGrid.locator('.helio-person img');
  await expect(consultantPortraits).toHaveCount(9);
  await expect
    .poll(() =>
      consultantPortraits.evaluateAll(
        (images) =>
          new Set(
            images.flatMap((image) =>
              image instanceof HTMLImageElement && image.naturalWidth > 0
                ? [image.currentSrc]
                : [],
            ),
          ).size,
      ),
    )
    .toBe(9);
  const selectedPortrait = page.locator('.helio-selected img');
  await expect(selectedPortrait).toHaveAttribute('src', taskPortrait!);
  const overloaded = capacityGrid.locator(
    '[aria-label="Amelia Grant, 16 Sep, 150% booked"]',
  );
  const bookingColor = await overloaded.evaluate(
    (cell) => getComputedStyle(cell).backgroundColor,
  );
  await capacityGrid
    .locator('[aria-label="Noah Williams, 16 Sep, 0% booked"]')
    .click();
  await expect(overloaded).toHaveCSS('background-color', bookingColor);
  await expect(capacityGrid.locator('revogr-focus.focused-cell')).toHaveCount(
    1,
  );
  await expect(selectedPortrait).not.toHaveAttribute('src', taskPortrait!);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('Noah Williams · Thu 17 Sep')).toBeVisible();
  await expect(
    page.getByText('No assignments on this day. Free for new work.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Today' }).click();
  await expect(page.getByText('Noah Williams · Tue 8 Sep')).toBeVisible();
  await page.getByRole('tab', { name: 'Tasks' }).click();
  await expect(page.getByRole('button', { name: 'Baseline' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.locator('.gantt-bar').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('the page fits the viewport and linked bars keep their native interactions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?use-case=industry-professional-services');
  const grid = page.locator('revo-grid');
  await expect(grid.locator('.gantt-bar').first()).toBeVisible();

  const task = grid.getByRole('button', {
    name: 'Workflow configuration and build',
    exact: true,
  });
  const link = grid.locator(
    '.gantt-dependency[data-dependency-id$="orion-build-orion-uat"]',
  );
  const route = link.locator('.gantt-dependency__stroke');
  const originalPath = await route.getAttribute('d');
  expect(originalPath).toBeTruthy();
  await grid
    .getByRole('button', {
      name: /From: Workflow configuration and build To: Client UAT and issue closure/,
    })
    .press('Enter');
  await expect(
    grid.getByRole('button', { name: /Delete dependency/ }),
  ).toBeVisible();

  const previousDate = await task.getAttribute('aria-description');
  await task.press('ArrowRight');
  await expect(task).not.toHaveAttribute('aria-description', previousDate!);
  await expect(route).not.toHaveAttribute('d', originalPath!);

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    const workspace = await page
      .getByRole('region', { name: 'Client delivery plan', exact: true })
      .boundingBox();
    expect(workspace!.x + workspace!.width).toBeLessThanOrEqual(viewport.width);
    expect(workspace!.y + workspace!.height).toBeLessThanOrEqual(
      viewport.height,
    );
    await expect(
      page.getByText('18 tasks · 9 dependencies · working calendar Mon–Fri'),
    ).toBeInViewport();
  }
});

test('the native conflict badge follows the deadline and Amelia’s booking', async ({
  page,
}) => {
  await page.goto('./?use-case=industry-professional-services');
  const grid = page.locator('revo-grid.helio-schedule');
  const badge = grid.locator(
    '[data-gantt-conflict-task="orion-uat-readiness"]',
  );
  await expect(badge).toHaveText('Amelia 150% · 1 day past deadline');
  await badge.click();
  const drawer = page.getByRole('dialog', { name: 'Schedule conflicts' });
  await expect(
    drawer.getByText('Resource overallocation').first(),
  ).toBeVisible();
  await expect(drawer.getByText('Missed deadline')).toBeVisible();
  await drawer.getByRole('button', { name: 'Close conflicts' }).click();

  const updateAllocation = (units: number) =>
    grid.evaluate(async (element: HTMLRevoGridElement, allocationUnits) => {
      const gantt = (await element.getPlugins()).find(
        (plugin) => 'getProjectSnapshot' in plugin && 'getConflicts' in plugin,
      ) as GanttPlugin;
      const project = gantt.getProjectSnapshot();
      if (!project)
        throw new Error('The project assignments could not be loaded');

      element.ganttAssignments = project.assignments.map((assignment) =>
        assignment.id === 'psa-amelia-meridian-design'
          ? { ...assignment, allocationUnits }
          : assignment,
      );
    }, units);

  await updateAllocation(0);
  await expect(badge).toHaveText('1 day past deadline');

  await grid.evaluate(async (element: HTMLRevoGridElement) => {
    const gantt = (await element.getPlugins()).find(
      (plugin) => 'getConflicts' in plugin && 'updateTask' in plugin,
    ) as GanttPlugin;
    if (
      !gantt.updateTask('orion-uat-readiness', { deadlineDate: '2026-09-22' })
    ) {
      throw new Error('The UAT deadline could not be updated');
    }
  });
  await expect(badge).toHaveCount(0);

  await updateAllocation(0.5);
  await expect(badge).toHaveText('Amelia 150%');
});

test('centers task names and owners in each task row', async ({ page }) => {
  await page.goto('./?use-case=industry-professional-services');
  const grid = page.locator('revo-grid').first();
  const rows = grid.locator('.rgRow:has(.helio-task-name)');
  await expect(rows.first()).toBeVisible();
  for (const baseline of [true, false]) {
    if (!baseline) await page.getByRole('button', { name: 'Baseline' }).click();
    await expect
      .poll(async () =>
        rows.evaluateAll((elements) =>
          Math.max(
            ...elements.map((row) => {
              const name = row
                .querySelector('.helio-task-name__label')
                ?.getBoundingClientRect();
              const owner = row
                .querySelector('.helio-owner')
                ?.getBoundingClientRect();
              const cell = row
                .querySelector('.gantt-task-name-cell')
                ?.getBoundingClientRect();
              if (!name || !owner || !cell) return Infinity;
              const center = (rect: DOMRect) => rect.top + rect.height / 2;
              return Math.max(
                Math.abs(center(name) - center(owner)),
                Math.abs(center(name) - center(cell)),
              );
            }),
          ),
        ),
      )
      .toBeLessThan(2);
  }
});
