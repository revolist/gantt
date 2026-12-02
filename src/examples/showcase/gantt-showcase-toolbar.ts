import { defineGanttToolbar, destroyGanttToolbar } from '@revolist/gantt';
import { createShowcaseToolbarOptions } from './gantt-showcase-config';

export { createShowcaseConfig } from './gantt-showcase-config';

export function mountShowcaseToolbar(
  host: HTMLElement,
  grid: HTMLRevoGridElement,
): () => void {
  defineGanttToolbar(host, { ...createShowcaseToolbarOptions(), grid });
  return () => destroyGanttToolbar(host);
}
