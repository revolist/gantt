import { describe, expect, it, vi } from 'vitest';
import {
  capacityDays,
  createCapacity,
  firstSelection,
} from '../../../../src/use-cases/professional-services/professional-services.capacity';
import {
  bookingGridRendered,
  focusBooking,
} from '../../../../src/use-cases/professional-services/professional-services.capacity-grid';

const capacity = createCapacity();
const other = { person: 'noah', date: '2026-09-17' };

function point(selection: typeof other) {
  return {
    x: capacityDays.findIndex(({ date }) => date === selection.date),
    y: capacity.findIndex(({ id }) => id === selection.person),
  };
}

function fixture() {
  const mock = {
    isConnected: true,
    getFocused: vi.fn().mockResolvedValue(null),
    setCellsFocus: vi.fn().mockResolvedValue(undefined),
  };
  const grid = mock as unknown as HTMLRevoGridElement;
  const render = () =>
    bookingGridRendered({ target: grid } as unknown as Event);
  return { mock, grid, render };
}

describe('capacity grid focus lifecycle', () => {
  it('uses the latest pre-render selection once, not on unrelated renders', async () => {
    const { mock, grid, render } = fixture();
    await focusBooking(grid, capacity, firstSelection);
    await focusBooking(grid, capacity, other);
    expect(mock.getFocused).not.toHaveBeenCalled();
    await render();
    expect(mock.setCellsFocus).toHaveBeenCalledExactlyOnceWith(
      point(other),
      point(other),
    );
    await render();
    expect(mock.setCellsFocus).toHaveBeenCalledTimes(1);
  });

  it('handles a render before the first selection and skips an identical focus', async () => {
    const { mock, grid, render } = fixture();
    await render();
    await focusBooking(grid, capacity, firstSelection);
    expect(mock.setCellsFocus).toHaveBeenCalledExactlyOnceWith(
      point(firstSelection),
      point(firstSelection),
    );
    mock.getFocused.mockResolvedValue({
      model: { id: firstSelection.person },
      column: { prop: firstSelection.date },
    });
    await focusBooking(grid, capacity, firstSelection);
    expect(mock.setCellsFocus).toHaveBeenCalledTimes(1);
  });

  it('coalesces a newer selection while focus is being read', async () => {
    const { mock, grid, render } = fixture();
    await render();
    let finish!: (value: null) => void;
    mock.getFocused.mockImplementationOnce(
      () => new Promise<null>((resolve) => (finish = resolve)),
    );
    const first = focusBooking(grid, capacity, firstSelection);
    await focusBooking(grid, capacity, other);
    finish(null);
    await first;
    expect(mock.setCellsFocus).toHaveBeenCalledExactlyOnceWith(
      point(other),
      point(other),
    );
  });

  it('does not focus a disconnected grid', async () => {
    const { mock, grid, render } = fixture();
    await focusBooking(grid, capacity, firstSelection);
    mock.isConnected = false;
    await render();
    expect(mock.setCellsFocus).not.toHaveBeenCalled();
  });
});
