import './gantt-horizontal-big-data.scss';
import { defineCustomElements } from '@revolist/revogrid/loader';
import { GanttPlugin, createDefaultTaskTableColumn } from '@revolist/gantt';
import { currentTheme, observeCurrentTheme } from '../../theme';
import { configureMobileGanttPanel } from '../../mobile-gantt-panel';
import {
  createGanttHorizontalBigDataSet,
  ganttHorizontalBigDataCalendars,
  ganttHorizontalBigDataConfig,
} from './gantt-horizontal-big-data-data';

defineCustomElements();

export function load(parentSelector: string): (() => void) | undefined {
  const parent = document.querySelector(parentSelector);
  if (!parent) return;

  const root = document.createElement('section');
  const grid = document.createElement('revo-grid');
  const data = createGanttHorizontalBigDataSet();

  root.className = 'gantt-horizontal-big-data-demo';
  grid.className = 'gantt-horizontal-big-data-grid';
  grid.hideAttribution = true;
  grid.theme = currentTheme().isDark() ? 'darkCompact' : 'compact';
  grid.plugins = [GanttPlugin];
  grid.columns = [createDefaultTaskTableColumn('name')];
  grid.gantt = ganttHorizontalBigDataConfig;
  grid.ganttDependencies = data.dependencies;
  grid.ganttCalendars = ganttHorizontalBigDataCalendars;
  const disconnectMobilePanel = configureMobileGanttPanel(grid);

  root.appendChild(grid);
  parent.appendChild(root);
  const disconnectTheme = observeCurrentTheme((isDark) => {
    grid.theme = isDark ? 'darkCompact' : 'compact';
  });

  grid.source = data.tasks;

  return () => {
    disconnectTheme();
    disconnectMobilePanel();
    root.remove();
  };
}
