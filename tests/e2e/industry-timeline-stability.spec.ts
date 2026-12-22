import { expect, test } from '@playwright/test';

const industryUseCases = [
  { id: 'professional-services', width: '66%' },
  { id: 'manufacturing', width: '68.75%' },
  { id: 'resource-planning', width: '66.7%' },
  { id: 'internal-tools', width: '69.6%' },
] as const;

for (const useCase of industryUseCases) {
  test(`${useCase.id} keeps its timeline aligned`, async ({ page }) => {
    await page.goto(`/?use-case=industry-${useCase.id}`);
    if (useCase.id === 'resource-planning') {
      await page.getByRole('tab', { name: 'Tasks' }).click();
    }
    const grid = page.locator('revo-grid:visible');
    const viewport = grid.locator('revogr-viewport-scroll.colPinEnd');
    const overlay = grid.locator('.gantt-viewport-col-pin-end');
    await expect(overlay).toBeVisible();
    await expect(
      grid.getByRole('separator', { name: 'Resize timeline panel' }),
    ).toHaveCount(1);
    await expect
      .poll(() =>
        grid.evaluate((element) => element.gantt?.initialTimelineWidth),
      )
      .toBe(useCase.width);
    await expect
      .poll(async () => {
        const gridWidth = await grid.evaluate((element) => element.clientWidth);
        const timelineWidth = await viewport.evaluate(
          (element) => element.clientWidth,
        );
        return Math.abs(
          timelineWidth - gridWidth * (parseFloat(useCase.width) / 100),
        );
      })
      .toBeLessThan(3);

    const checkAlignment = async () => {
      const offsets = await grid.evaluate(async (element) => {
        const viewport = element.querySelector<HTMLElement>(
          'revogr-viewport-scroll.colPinEnd',
        )!;
        const overlay = element.querySelector<HTMLElement>(
          '.gantt-viewport-col-pin-end',
        )!;
        const positions: number[] = [];
        for (let frame = 0; frame < 60; frame++) {
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
          );
          positions.push(
            overlay.getBoundingClientRect().left -
              viewport.getBoundingClientRect().left,
          );
        }
        return positions;
      });
      expect(Math.max(...offsets.map(Math.abs))).toBeLessThan(2);
    };

    await checkAlignment();
    if (useCase.id === 'professional-services') {
      const initialScroll = await viewport.evaluate(
        (element) => element.scrollLeft,
      );
      await viewport.evaluate((element) => {
        element.scrollLeft += 180;
      });
      await expect
        .poll(() => viewport.evaluate((element) => element.scrollLeft))
        .toBeGreaterThan(initialScroll);
      await checkAlignment();
    }
  });
}
