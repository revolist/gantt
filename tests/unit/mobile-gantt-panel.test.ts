import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureMobileGanttPanel } from '../../src/mobile-gantt-panel';

afterEach(() => vi.unstubAllGlobals());

describe('mobile Gantt panel', () => {
  it('retries after grid render and adjusts the panel once', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const grid = new EventTarget() as HTMLRevoGridElement;
    const setPanelWidth = vi.fn();
    Object.defineProperties(grid, {
      isConnected: { value: true },
      clientWidth: { value: 360 },
      getPlugins: {
        value: vi
          .fn()
          .mockRejectedValueOnce(new Error('not ready'))
          .mockResolvedValue([{ getPanelWidth: () => 180, setPanelWidth }]),
      },
    });
    const dispose = configureMobileGanttPanel(grid);
    await vi.waitFor(() => expect(grid.getPlugins).toHaveBeenCalledTimes(1));
    grid.dispatchEvent(new Event('aftergridrender'));
    await vi.waitFor(() => expect(setPanelWidth).toHaveBeenCalledOnce());
    expect(setPanelWidth).toHaveBeenCalledWith(150);
    grid.dispatchEvent(new Event('aftergridrender'));
    expect(grid.getPlugins).toHaveBeenCalledTimes(2);
    dispose();
  });

  it('retries a render that arrives during an initial lookup', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const grid = new EventTarget() as HTMLRevoGridElement;
    const setPanelWidth = vi.fn();
    let resolveFirst!: (plugins: unknown[]) => void;
    const getPlugins = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValue([{ getPanelWidth: () => 180, setPanelWidth }]);
    Object.defineProperties(grid, {
      isConnected: { value: true },
      clientWidth: { value: 360 },
      getPlugins: { value: getPlugins },
    });
    const dispose = configureMobileGanttPanel(grid);
    grid.dispatchEvent(new Event('aftergridrender'));
    resolveFirst([]);
    await vi.waitFor(() => expect(setPanelWidth).toHaveBeenCalledWith(150));
    expect(getPlugins).toHaveBeenCalledTimes(2);
    dispose();
  });

  it('does not adjust after disposal', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const grid = new EventTarget() as HTMLRevoGridElement;
    const setPanelWidth = vi.fn();
    let resolvePlugins!: (plugins: unknown[]) => void;
    Object.defineProperties(grid, {
      isConnected: { value: true },
      clientWidth: { value: 360 },
      getPlugins: {
        value: vi.fn(
          () =>
            new Promise((resolve) => {
              resolvePlugins = resolve;
            }),
        ),
      },
    });
    const dispose = configureMobileGanttPanel(grid);
    dispose();
    resolvePlugins([{ getPanelWidth: () => 180, setPanelWidth }]);
    await Promise.resolve();
    await Promise.resolve();
    expect(setPanelWidth).not.toHaveBeenCalled();
  });
});
