import { defineCustomElements } from '@revolist/revogrid/loader';
import { mountErpCockpit } from './erp-cockpit';

defineCustomElements();

export function load(parentSelector: string): (() => void) | undefined {
  const parent = document.querySelector(parentSelector);
  if (!parent) return;
  const host = document.createElement('section');
  const panel = document.createElement('div');
  panel.className = 'erp-cockpit-panel';
  panel.append(document.createElement('revo-grid'));
  host.append(panel);
  parent.append(host);
  const destroy = mountErpCockpit(host, panel);
  return () => {
    destroy();
    host.remove();
  };
}
