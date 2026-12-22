import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import { Legend, SegmentedSwitch } from '@revolist/ui/react';
import { ButtonControl } from '@revolist/ui/react-control';
import '@revolist/ui/styles.css';
import './professional-services.presentation.scss';
import { currentTheme, observeCurrentTheme } from '../../theme';
import {
  createCapacity,
  firstSelection,
  readCapacity,
  resourceLegend,
  resourceRange,
  resourceSubtitle,
  type ResourceSelection,
} from './professional-services.capacity';
import { DeliveryCapacity } from './professional-services.capacity.react';
import {
  PROFESSIONAL_SERVICES_TASKS as tasks,
  PROFESSIONAL_SERVICES_BASELINES as baselines,
  PROFESSIONAL_SERVICES_DEPENDENCIES as dependencies,
  PROFESSIONAL_SERVICES_RESOURCES as resources,
  PROFESSIONAL_SERVICES_ASSIGNMENTS as assignments,
  PROFESSIONAL_SERVICES_CALENDARS as calendars,
  REPORT_DATE,
} from './professional-services.data';
import {
  applyScheduleOverlays,
  columns,
  gridClass,
  plugins,
  showReportDate,
  taskLegend,
  taskSubtitle,
  title,
  viewOptions,
  zoomOptions,
  zoomSchedule,
  type DeliveryView,
  type DeliveryZoom,
} from './professional-services.schedule';

const EnterpriseGrid = RevoGrid as React.ComponentType<
  React.ComponentProps<typeof RevoGrid> & {
    ganttDependencies: typeof dependencies;
    ganttCalendars: typeof calendars;
    ganttResources: typeof resources;
    ganttAssignments: typeof assignments;
    ganttBaselines: typeof baselines;
  }
>;

export default function ProfessionalServicesGanttDemo() {
  const grid = useRef<HTMLRevoGridElement>(null);
  const [dark, setDark] = useState(() => currentTheme().isDark());
  const [view, setView] = useState<DeliveryView>('tasks');
  const [zoom, setZoom] = useState<DeliveryZoom>('week');
  const [baseline, setBaseline] = useState(true);
  const [criticalPath, setCriticalPath] = useState(true);
  const [selected, setSelected] = useState<ResourceSelection>(firstSelection);
  const [capacity, setCapacity] = useState(() => createCapacity());
  const source = useMemo(() => tasks.map((task) => ({ ...task })), []);
  const resourcesVisible = view === 'resources';
  useEffect(() => observeCurrentTheme(setDark), []);
  useEffect(() => {
    applyScheduleOverlays(grid.current, baseline, criticalPath);
  }, [baseline, criticalPath]);

  async function changeView(next: string | number) {
    setView(next as DeliveryView);
    if (next === 'resources') setCapacity(await readCapacity(grid.current));
  }

  function changeZoom(next: string | number) {
    const level = next as DeliveryZoom;
    setZoom(level);
    void zoomSchedule(grid.current, level);
  }

  function today() {
    if (resourcesVisible) setSelected({ ...selected, date: REPORT_DATE });
    else void showReportDate(grid.current);
  }

  function openConflict() {
    setSelected(firstSelection);
    void changeView('resources');
  }

  return (
    <section
      className={dark ? 'helio helio--dark' : 'helio'}
      aria-label={title}
    >
      <header className="helio-header">
        <h1>{title}</h1>
        <p>{resourcesVisible ? resourceSubtitle : taskSubtitle}</p>
      </header>
      <div className="helio-card">
        <div
          className="helio-toolbar"
          role="toolbar"
          aria-label={resourcesVisible ? 'Resource tools' : 'Gantt tools'}
        >
          <SegmentedSwitch
            value={view}
            options={[...viewOptions]}
            ariaLabel="View"
            role="tablist"
            onChange={changeView}
          />
          {resourcesVisible ? (
            <span className="helio-range">{resourceRange}</span>
          ) : (
            <SegmentedSwitch
              value={zoom}
              options={[...zoomOptions]}
              ariaLabel="Timeline scale"
              role="radiogroup"
              onChange={changeZoom}
            />
          )}
          <ButtonControl type="button" onClick={today}>
            Today
          </ButtonControl>
          {resourcesVisible ? (
            <Legend
              label="Resource capacity"
              className="helio-tools"
              items={resourceLegend}
            />
          ) : (
            <div className="helio-tools">
              <ButtonControl
                type="button"
                className="rv-btn-ghost"
                onClick={openConflict}
              >
                <i className="helio-swatch helio-swatch--conflict" />1 capacity
                conflict
              </ButtonControl>
              <ButtonControl
                type="button"
                aria-pressed={baseline}
                onClick={() => setBaseline(!baseline)}
              >
                <i className="helio-swatch helio-swatch--baseline" />
                Baseline
              </ButtonControl>
              <ButtonControl
                type="button"
                aria-pressed={criticalPath}
                onClick={() => setCriticalPath(!criticalPath)}
              >
                <i className="helio-swatch helio-swatch--critical" />
                Critical path
              </ButtonControl>
            </div>
          )}
        </div>
        <div
          hidden={resourcesVisible}
          className="helio-task-panel"
          aria-label="Gantt chart"
        >
          <EnterpriseGrid
            ref={grid}
            className={gridClass}
            data-scale={zoom}
            theme={dark ? 'darkCompact' : 'compact'}
            hideAttribution
            range
            resize
            rowClass="deliveryRowClass"
            plugins={plugins}
            columns={columns}
            source={source}
            ganttDependencies={dependencies}
            ganttCalendars={calendars}
            ganttResources={resources}
            ganttAssignments={assignments}
            ganttBaselines={baselines}
          />
          <footer className="helio-footer">
            <Legend label="Schedule legend" items={taskLegend} />
            <span>
              {source.length} tasks · {dependencies.length} dependencies ·
              working calendar Mon–Fri
            </span>
          </footer>
        </div>
        {resourcesVisible && (
          <DeliveryCapacity
            dark={dark}
            capacity={capacity}
            selected={selected}
            onSelect={setSelected}
          />
        )}
      </div>
    </section>
  );
}
