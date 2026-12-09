import {
  DEFAULT_TIMELINE_ZOOM_LEVELS,
  type GanttPluginConfig,
  type GanttToolbarOptions,
} from '@revolist/gantt';
import {
  SHOWCASE_COLUMN_OPTIONS,
  SHOWCASE_GANTT_CONFIG,
} from './data/gantt-project-data';
import { showcaseTaskBarColor } from './gantt-showcase-appearance';
import { showcaseViewOptions } from './gantt-showcase-view-options';

export function createShowcaseConfig(): GanttPluginConfig {
  return {
    ...SHOWCASE_GANTT_CONFIG,
    taskCreateOnTimeline: true,
    scrollToTaskOnCellClick: true,
    zoom: {
      levels: DEFAULT_TIMELINE_ZOOM_LEVELS.filter((level) =>
        ['day-week', 'week-month', 'month-quarter', 'quarter-year'].includes(
          level.id,
        ),
      ).map((level) =>
        level.id === 'week-month' ? { ...level, tickWidth: 62 } : level,
      ),
    },
    visuals: {
      ...SHOWCASE_GANTT_CONFIG.visuals,
      taskBarColorHook: showcaseTaskBarColor,
      showBaseline: false,
      showCriticalPath: false,
      shadeNonWorkingTime: false,
      taskLabelPlacement: 'auto',
    },
  };
}

export function createShowcaseToolbarOptions(): Omit<GanttToolbarOptions, 'grid'> {
  return {
    columns: SHOWCASE_COLUMN_OPTIONS.map(({ prop, label, defaultVisible }) => ({
      prop,
      label,
      visible: defaultVisible,
    })),
    controls: { baseline: true },
    slots: { 'viewTimeline.after': showcaseViewOptions },
  };
}
