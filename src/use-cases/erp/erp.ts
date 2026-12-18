import { defineCustomElements } from '@revolist/revogrid/loader';
import { mountErpCockpit } from './erp-cockpit';

defineCustomElements();

export function load(parentSelector: string): (() => void) | undefined {
  const parent = document.querySelector(parentSelector);
  if (!parent) return;
  const host = document.createElement('section');
  const panel = document.createElement('div');
  panel.className = 'erp-cockpit-panel';
  const grid = document.createElement('revo-grid');
  let destroy: (() => void) | undefined;
  grid.addEventListener(
    'aftergridinit',
    () => {
      destroy = mountErpCockpit(host, panel);
    },
    { once: true },
  );
  panel.append(grid);
  host.append(panel);
  parent.append(host);
  return () => {
    destroy?.();
    host.remove();
  };
}
