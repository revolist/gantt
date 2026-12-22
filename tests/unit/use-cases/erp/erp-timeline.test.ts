import { describe, expect, it, vi } from 'vitest';
import { GANTT_SEARCH_EVENT } from '@revolist/gantt';
import {
  createErpTimelineConfig,
  createErpTimelineColumns,
  ERP_STATUS_DATE,
  filterErpTimelineRows,
  searchErpTimeline,
  withErpSearchTags,
} from '../../../../src/use-cases/erp/erp-timeline';
import { ERP_TASKS } from '../../../../src/use-cases/erp/erp.data';

describe('ERP timeline projection', () => {
  it('uses the work-order layout, authored baseline and fixture status date', () => {
    expect(createErpTimelineColumns().map(({ name }) => name)).toEqual([
      'Operation',
      'Order',
      'Work center',
      'State',
    ]);
    const config = createErpTimelineConfig({
      showBaseline: true,
      showCriticalPath: false,
      zoom: 'days',
    });
    expect(config.visuals).toMatchObject({
      baselineId: 'erp-approved',
      projectLineDate: ERP_STATUS_DATE,
      showBaseline: true,
      showCriticalPath: false,
    });
    expect(config.zoom?.levels?.map((level) => level.tickUnit)).toEqual([
      'day',
      'week',
      'month',
    ]);
  });

  it('chooses weekly resource load buckets on a wider scale', () => {
    expect(
      createErpTimelineConfig({
        showBaseline: false,
        showCriticalPath: true,
        resourcePlanning: true,
        zoom: 'months',
      }),
    ).toMatchObject({
      zoomPreset: 'month-quarter',
      resourcePlanning: { enabled: true, loadGranularity: 'week' },
    });
  });

  it('updates bar state when an operation changes its workflow status', () => {
    const hook = createErpTimelineConfig({
      showBaseline: false,
      showCriticalPath: false,
      zoom: 'days',
    }).visuals!.taskBarColorHook!;
    type Context = Parameters<typeof hook>[0];
    function color(workflowStatusKey: string) {
      return hook({
        row: { taskKind: 'task', statusLabel: 'Ready', workflowStatusKey },
      } as unknown as Context);
    }

    expect(color('not-started')).toMatchObject({ className: 'erp-bar--ready' });
    expect(color('done')).toMatchObject({ className: 'erp-bar--done' });
  });

  it('can find orders, work centers and machines in native Gantt search', () => {
    const row = ERP_TASKS.find(({ id }) => id === 'wo-8041-machine')!;
    const projected = withErpSearchTags({ ...row, tags: ['original'] });
    expect(projected.tags).toEqual([
      'original',
      row.orderNumber,
      row.workCenter,
      row.machine,
    ]);

    const grid = new EventTarget();
    const search = vi.fn();
    grid.addEventListener(GANTT_SEARCH_EVENT, search);
    searchErpTimeline(grid as HTMLRevoGridElement, projected.orderNumber!);
    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { query: projected.orderNumber } }),
    );
  });

  it('excludes conflicts without removing their orders or release context', async () => {
    const grid = {
      getSource: vi.fn().mockResolvedValue([
        { id: 'release', parentId: null },
        { id: 'order', parentId: 'release' },
        { id: 'affected-op', parentId: 'order' },
        { id: 'other-op', parentId: 'order' },
      ]),
      addTrimmed: vi.fn(),
    };
    const gridElement = grid as unknown as HTMLRevoGridElement;
    await filterErpTimelineRows(gridElement, new Set(['affected-op']));
    expect(grid.addTrimmed).toHaveBeenLastCalledWith(
      { 2: true },
      'erp-conflicts',
    );
    await filterErpTimelineRows(gridElement);
    expect(grid.addTrimmed).toHaveBeenLastCalledWith({}, 'erp-conflicts');
  });
});
