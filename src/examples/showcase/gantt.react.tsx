import '@revolist/ui/styles.css';
import './gantt.scss';
import React, { useEffect, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import { GanttToolbar } from '@revolist/gantt/react';
import { currentTheme, observeCurrentTheme } from '../../theme';
import { configureMobileGanttPanel } from '../../mobile-gantt-panel';
import { createGanttShowcaseState } from './gantt-showcase-state';

export default function GanttShowcase() {
  const [state] = useState(createGanttShowcaseState);
  const [isDark, setIsDark] = useState(() => currentTheme().isDark());
  const [grid, setGrid] = useState<HTMLRevoGridElement | null>(null);
  const theme = isDark ? 'darkCompact' : 'compact';
  const appearance = isDark ? 'dark' : 'light';

  useEffect(() => observeCurrentTheme(setIsDark), []);
  useEffect(() => {
    if (grid) return configureMobileGanttPanel(grid);
  }, [grid]);

  return (
    <section className={`gantt-showcase-shell grow h-full gantt-showcase-shell--${appearance}`}>
      <div className="gantt-showcase-controls">
        {grid && <GanttToolbar grid={grid} options={state.toolbarOptions} />}
      </div>
      <RevoGrid
        ref={setGrid}
        className="gantt-showcase-grid"
        theme={theme}
        readonly={false}
        range
        resize
        rowSize={42}
        rowHeaders={false}
        hideAttribution
        autoSizeColumn={false}
        plugins={state.plugins}
        hideColumns={state.hiddenColumns}
        columns={state.columns}
        gantt={state.gantt}
        ganttDependencies={state.dependencies}
        ganttCalendars={state.calendars}
        ganttResources={state.resources}
        ganttAssignments={state.assignments}
        ganttBaselines={state.baselines}
        source={state.source}
      />
    </section>
  );
}
