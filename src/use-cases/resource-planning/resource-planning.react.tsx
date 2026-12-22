import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import {
  Button,
  ButtonGroup,
  Dropdown,
  Legend,
  SegmentedSwitch,
} from '@revolist/ui/react';
import { ButtonControl } from '@revolist/ui/react-control';
import '@revolist/ui/styles.css';
import './resource-planning.presentation.scss';
import { currentTheme, observeCurrentTheme } from '../../theme';
import {
  capacityPeriod,
  createInitialProject,
  initialDate,
  projectCapacity,
  shiftPeriod,
  type CapacityScale,
  type PlanningView,
} from './resource-planning.capacity';
import {
  allRoles,
  assignments,
  baselines,
  calendars,
  capacityColumns,
  capacityGridHeight,
  capacityGridColumnSize,
  capacityLegend,
  capacityPlugins,
  dependencies,
  labels,
  levelingResult,
  readProject,
  roleOptions,
  rolePickerConfig,
  selectedRole,
  resources,
  scaleOptions,
  scheduleConfig,
  taskColumns,
  taskPlugins,
  tasks,
  viewOptions,
} from './resource-planning.workspace';

const TaskGrid = RevoGrid as React.ComponentType<
  React.ComponentProps<typeof RevoGrid> & {
    gantt: ReturnType<typeof scheduleConfig>;
    ganttDependencies: typeof dependencies;
    ganttCalendars: typeof calendars;
    ganttResources: typeof resources;
    ganttAssignments: typeof assignments;
    ganttBaselines: typeof baselines;
  }
>;

export default function ResourcePlanningGanttDemo() {
  const grid = useRef<HTMLRevoGridElement>(null);
  const [view, setView] = useState<PlanningView>('resources');
  const [scale, setScale] = useState<CapacityScale>('day');
  const [date, setDate] = useState(initialDate);
  const [role, setRole] = useState('');
  const [leveled, setLeveled] = useState(false);
  const [baseline, setBaseline] = useState(false);
  const [critical, setCritical] = useState(true);
  const [dark, setDark] = useState(() => currentTheme().isDark());
  const [project, setProject] = useState(createInitialProject);
  const theme = dark ? 'darkCompact' : 'compact';
  const data = useMemo(
    () => projectCapacity(project, leveled),
    [project, leveled],
  );
  const roles = useMemo(
    () => roleOptions(project.resources.map(({ role }) => role)),
    [project],
  );
  const period = useMemo(
    () => capacityPeriod(data, date, scale, role),
    [data, date, scale, role],
  );
  const columns = useMemo(
    () => capacityColumns(period, scale),
    [period, scale],
  );
  const team = useMemo(() => [period.team], [period.team]);
  const source = useMemo(() => tasks.map((task) => ({ ...task })), []);
  const gantt = useMemo(
    () => scheduleConfig(baseline, critical, leveled),
    [baseline, critical, leveled],
  );

  useEffect(() => observeCurrentTheme(setDark), []);
  useEffect(() => {
    if (view !== 'resources') return;
    let active = true;
    void readProject(grid.current).then((snapshot) => {
      if (active && snapshot?.tasks.length) setProject(snapshot);
    });
    return () => {
      active = false;
    };
  }, [view]);

  function page(direction: -1 | 1) {
    setDate((current) => shiftPeriod(current, scale, direction));
  }

  return (
    <section
      className={dark ? 'pace pace--dark' : 'pace'}
      aria-label={labels.title}
    >
      <header className="pace-header">
        <h1>{labels.title}</h1>
        <p>{labels.subtitle}</p>
      </header>
      <div className="pace-workspace">
        <div className="pace-toolbar">
          <SegmentedSwitch
            value={view}
            options={viewOptions}
            ariaLabel={labels.view}
            role="tablist"
            onChange={(value) => setView(value as PlanningView)}
          />
          {view === 'resources' ? (
            <div className="pace-actions">
              <ButtonGroup className="pace-period" label={labels.period}>
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={labels.previous}
                  onClick={() => page(-1)}
                >
                  ‹
                </Button>
                <span className="pace-period-label" aria-live="polite">
                  {period.label}
                </span>
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={labels.next}
                  onClick={() => page(1)}
                >
                  ›
                </Button>
              </ButtonGroup>
              <SegmentedSwitch
                value={scale}
                options={scaleOptions}
                ariaLabel={labels.scale}
                role="radiogroup"
                onChange={(value) => setScale(value as CapacityScale)}
              />
              <div className="pace-role-slot">
                <Dropdown
                  className="rv-select"
                  value={role || allRoles}
                  source={roles}
                  config={rolePickerConfig}
                  onChange={(value) => setRole(selectedRole(value))}
                />
              </div>
              <ButtonControl type="button" onClick={() => setLeveled(!leveled)}>
                {leveled ? labels.undoLevel : labels.autoLevel}
              </ButtonControl>
            </div>
          ) : (
            <div className="pace-actions">
              <ButtonControl
                type="button"
                aria-pressed={baseline}
                onClick={() => setBaseline(!baseline)}
              >
                {labels.baseline}
              </ButtonControl>
              <ButtonControl
                type="button"
                aria-pressed={critical}
                onClick={() => setCritical(!critical)}
              >
                {labels.criticalPath}
              </ButtonControl>
            </div>
          )}
        </div>
        {view === 'resources' && (
          <div
            className="pace-resource-panel"
            role="region"
            aria-label={labels.heatmap}
          >
            <RevoGrid
              className="pace-capacity cell-border"
              theme={theme}
              columns={columns}
              plugins={capacityPlugins}
              source={period.rows}
              pinnedBottomSource={team}
              style={{ height: capacityGridHeight(period.rows.length, scale) }}
              rowSize={44}
              colSize={capacityGridColumnSize(scale)}
              hideAttribution
              readonly
              stretch="all"
            />
            <footer className="pace-footer">
              <Legend label={labels.legend} items={capacityLegend} />
              <span>{labels.hint}</span>
            </footer>
          </div>
        )}
        <div hidden={view !== 'tasks'} className="pace-task-panel">
          <TaskGrid
            ref={grid}
            theme={theme}
            columns={taskColumns}
            source={source}
            plugins={taskPlugins}
            gantt={gantt}
            ganttDependencies={dependencies}
            ganttCalendars={calendars}
            ganttResources={resources}
            ganttAssignments={assignments}
            ganttBaselines={baselines}
            rowSize={40}
            hideAttribution
            range
            resize
          />
        </div>
        <div className="pace-status" role="status">
          {leveled ? levelingResult(data.moved, data.conflicts) : ''}
        </div>
      </div>
    </section>
  );
}
