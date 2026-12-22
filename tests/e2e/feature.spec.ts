import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const feature = JSON.parse(
  readFileSync(new URL('../../feature.json', import.meta.url), 'utf8'),
) as { title: string };

const industryUseCases = [
  {
    id: 'industry-erp',
    project: 'erp-production-release-0826',
    tasks: 19,
    dependencies: 15,
    bar: '.gantt-bar',
  },
  {
    id: 'industry-construction',
    project: 'riverside-clinic-expansion-2026',
    tasks: 21,
    dependencies: 18,
    bar: '.gantt-bar',
  },
  {
    id: 'industry-manufacturing',
    project: 'manufacturing-valve-actuator-cell-2026',
    tasks: 21,
    dependencies: 17,
    bar: '.gantt-bar',
  },
  {
    id: 'industry-resource-planning',
    project: 'resource-portfolio-q4-2026',
    tasks: 22,
    dependencies: 23,
    bar: '.gantt-bar',
  },
  {
    id: 'industry-internal-tools',
    project: 'internal-release-48-readiness-2026',
    tasks: 22,
    dependencies: 22,
    bar: '.gantt-bar',
  },
] as const;

test(`${feature.title} mounts without browser errors`, async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  const grid = page.locator('revo-grid').first();
  await expect(grid).toBeVisible({ timeout: 15_000 });
  await expect(grid.locator('.gantt-bar').first()).toBeVisible({
    timeout: 15_000,
  });
  const toolbar = page.getByRole('toolbar', {
    name: 'Gantt toolbar',
    exact: true,
  });
  await expect(toolbar).toBeVisible();
  await expect(
    toolbar.getByRole('searchbox', { name: 'Search tasks' }),
  ).toBeVisible();
  const zoom = toolbar.getByRole('slider', { name: 'Timeline zoom level' });
  await expect(zoom).toBeVisible();
  const initialZoom = await zoom.inputValue();
  await toolbar.getByRole('button', { name: 'Zoom out', exact: true }).click();
  await expect(zoom).not.toHaveValue(initialZoom);
  await expect(grid.locator('.gantt-bar').first()).toBeVisible();
  await toolbar.getByRole('button', { name: 'View', exact: true }).click();
  const baseline = page.getByRole('checkbox', {
    name: 'Toggle baseline',
    exact: true,
  });
  await baseline.check();
  await expect(baseline).toBeChecked();
  await expect(grid.locator('.gantt-bar__label').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('mounts the 10,000-task example from the multi-example host', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?example=big-data');
  const grid = page.locator('revo-grid');
  await expect(grid).toBeVisible({ timeout: 20_000 });
  await expect
    .poll(
      async () =>
        grid.evaluate((element) => {
          const ganttGrid = element as HTMLRevoGridElement;
          return {
            tasks: ganttGrid.source?.length ?? 0,
            dependencies: ganttGrid.ganttDependencies?.length ?? 0,
          };
        }),
      { timeout: 20_000 },
    )
    .toEqual({ tasks: 10_000, dependencies: 19_796 });
  await expect(grid.locator('.gantt-bar').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('mounts the twenty-year horizontal example from the multi-example host', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?example=horizontal-big-data');
  const grid = page.locator('revo-grid');
  await expect(grid).toBeVisible({ timeout: 20_000 });
  await expect
    .poll(
      async () =>
        grid.evaluate((element) => {
          const ganttGrid = element as HTMLRevoGridElement;
          return {
            tasks: ganttGrid.source?.length ?? 0,
            dependencies: ganttGrid.ganttDependencies?.length ?? 0,
            zoomPreset: ganttGrid.gantt?.zoomPreset,
          };
        }),
      { timeout: 20_000 },
    )
    .toEqual({
      tasks: 100,
      dependencies: 194,
      zoomPreset: 'month-quarter',
    });
  await expect(grid.locator('.gantt-bar').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('mounts the reproducible browser benchmark with a measurable readiness contract', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?example=benchmark&tasks=100&density=normal&span=quarter');
  await page.waitForFunction(
    () => Boolean(window.__GANTT_BENCHMARK__),
    undefined,
    { timeout: 20_000 },
  );
  const readiness = await page.evaluate(
    () => window.__GANTT_BENCHMARK__!.readiness,
  );
  expect(readiness.taskCount).toBe(100);
  expect(readiness.dependencyCount).toBe(198);
  expect(readiness.applyToInteractiveMs).toBeGreaterThan(0);
  expect(readiness.dom.taskBars).toBeGreaterThan(0);
  expect(readiness.dom.uniqueMountedRows).toBeLessThan(100);
  await expect(
    page.getByText(
      '10,000 editable tasks and 19,796 dependencies in a live browser demo',
    ),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

for (const useCase of industryUseCases) {
  test(`${useCase.id} renders its polished Gantt without viewport artifacts`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`/?use-case=${useCase.id}`);
    const isCapacity = useCase.id === 'industry-resource-planning';
    if (isCapacity) await page.getByRole('tab', { name: 'Tasks' }).click();
    const shell = page.locator(isCapacity ? '.pace' : '.industry-gantt-shell');
    const grid = shell.locator('revo-grid:visible').first();
    const visibleBar = page.locator(useCase.bar).first();
    await expect(shell).toBeVisible({ timeout: 20_000 });
    await expect(grid).toBeVisible({ timeout: 20_000 });
    await expect(visibleBar).toBeVisible({ timeout: 20_000 });

    await expect
      .poll(
        async () =>
          grid.evaluate(async (element) => {
            const ganttGrid = element as HTMLRevoGridElement;
            const plugins = await ganttGrid.getPlugins();
            const ganttPlugin = plugins.find(
              (plugin) =>
                typeof (plugin as { getProjectSnapshot?: unknown })
                  .getProjectSnapshot === 'function',
            ) as
              | {
                  getProjectSnapshot?: () => {
                    tasks?: unknown[];
                    dependencies?: unknown[];
                  };
                }
              | undefined;
            const snapshot = ganttPlugin?.getProjectSnapshot?.();
            return {
              project: ganttGrid.gantt?.id,
              tasks: snapshot?.tasks?.length ?? ganttGrid.source?.length ?? 0,
              dependencies:
                snapshot?.dependencies?.length ??
                ganttGrid.ganttDependencies?.length ??
                0,
            };
          }),
        { timeout: 20_000 },
      )
      .toEqual({
        project: useCase.project,
        tasks: useCase.tasks,
        dependencies: useCase.dependencies,
      });

    const bounds = await page.evaluate(() => {
      const shellElement = document.querySelector<HTMLElement>(
        '.industry-gantt-shell, .pace',
      );
      const gridElement = shellElement?.querySelector<HTMLElement>(
        'revo-grid:not([hidden] revo-grid)',
      );
      if (!shellElement || !gridElement) return null;
      const shellRect = shellElement.getBoundingClientRect();
      const gridRect = gridElement.getBoundingClientRect();
      return {
        bodyOverflowX:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        bodyOverflowY:
          document.documentElement.scrollHeight -
          document.documentElement.clientHeight,
        gridInsideShell:
          gridRect.left >= shellRect.left &&
          gridRect.right <= shellRect.right + 1 &&
          gridRect.top >= shellRect.top &&
          gridRect.bottom <= shellRect.bottom + 1,
        gridWidth: Math.round(gridRect.width),
        gridHeight: Math.round(gridRect.height),
      };
    });
    expect(bounds).not.toBeNull();
    expect(bounds?.bodyOverflowX).toBe(0);
    expect(bounds?.bodyOverflowY).toBe(0);
    expect(bounds?.gridInsideShell).toBe(true);
    expect(bounds?.gridWidth).toBeGreaterThanOrEqual(1_190);
    expect(bounds?.gridHeight).toBeGreaterThanOrEqual(500);

    if (useCase.id === 'industry-erp') {
      const settings = page.getByRole('combobox', {
        name: 'Timeline settings',
      });
      await settings.click();
      const baseline = page.getByRole('option', { name: 'Baseline' });
      const criticalPath = page.getByRole('option', { name: 'Critical path' });
      await expect(baseline).toHaveAttribute('aria-selected', 'true');
      await baseline.click();
      await expect(baseline).toHaveAttribute('aria-selected', 'false');
      await criticalPath.click();
      await expect(criticalPath).toHaveAttribute('aria-selected', 'false');
      await page.keyboard.press('Escape');
      await expect(settings).toHaveAttribute('aria-expanded', 'false');
    } else {
      const baseline = page.getByRole('button', {
        name: 'Baseline',
        exact: true,
      });
      const criticalPath = page.getByRole('button', {
        name: 'Critical path',
        exact: true,
      });
      await baseline.click();
      await expect(baseline).toHaveAttribute('aria-pressed', 'true');
      await criticalPath.click();
      await expect(criticalPath).toHaveAttribute('aria-pressed', 'false');
    }
    await expect(visibleBar).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('simple-construction mounts with its Gantt bindings', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?use-case=simple-construction');
  const grid = page.locator('revo-grid').first();
  await expect(grid).toBeVisible({ timeout: 20_000 });
  await expect
    .poll(
      async () =>
        grid.evaluate((element) => ({
          project: (element as HTMLRevoGridElement).gantt?.id,
          tasks: (element as HTMLRevoGridElement).source?.length ?? 0,
        })),
      { timeout: 20_000 },
    )
    .toMatchObject({
      project: 'simple-construction-gantt',
      tasks: expect.any(Number),
    });
  await expect
    .poll(
      async () =>
        grid.evaluate(
          (element) => (element as HTMLRevoGridElement).source?.length ?? 0,
        ),
      { timeout: 20_000 },
    )
    .toBeGreaterThan(3);
  await expect(grid.locator('.gantt-bar').first()).toBeVisible({
    timeout: 20_000,
  });
  expect(errors).toEqual([]);
});

test('simple construction shows stable days and uses the shared calendar', async ({
  page,
}) => {
  await page.goto('/?use-case=simple-construction');
  const grid = page.locator('revo-grid').first();
  await expect(grid.locator('.gantt-bar').first()).toBeVisible({
    timeout: 20_000,
  });
  const durations = () =>
    grid.evaluate(async (element) =>
      ((await (element as HTMLRevoGridElement).getSource()) as any[])
        .slice(0, 3)
        .map((row) => row.formattedDuration),
    );
  await expect.poll(durations).toEqual(['362 days', '12 days', '1 day']);
  await page.locator('button[title="Show only Riverbank Apartments"]').click();
  await page.getByRole('button', { name: 'Look-Ahead', exact: true }).click();
  const start = page.getByRole('button', { name: 'Choose start date' });
  await start.click();
  await expect(start).toHaveAttribute('aria-expanded', 'true');
  await start.click();
  await expect(start).toHaveAttribute('aria-expanded', 'false');
  await start.click();
  await page
    .getByRole('dialog', { name: 'Start date' })
    .locator('[data-calendar-date="2026-08-20"]')
    .click();
  await expect(page.getByRole('textbox', { name: 'Start date' })).toHaveValue(
    '2026-08-20',
  );
  await expect(page.locator('input[type="date"]')).toHaveCount(0);
  await expect.poll(durations).toEqual(['362 days', '12 days', '1 day']);
});
