import '@revolist/ui/styles.css';
import { UiControlDirective } from '@revolist/ui/angular-control';
import { ButtonGroup } from '@revolist/ui/angular/button-group';
import { Dropdown } from '@revolist/ui/angular/dropdown';
import { Legend } from '@revolist/ui/angular/legend';
import { SegmentedSwitch } from '@revolist/ui/angular/segmented-switch';
import {
  Component,
  DestroyRef,
  ElementRef,
  NO_ERRORS_SCHEMA,
  ViewEncapsulation,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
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

@Component({
  selector: 'resource-planning-gantt-grid',
  standalone: true,
  imports: [
    UiControlDirective,
    ButtonGroup,
    Dropdown,
    Legend,
    SegmentedSwitch,
    RevoGrid,
  ],
  schemas: [NO_ERRORS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  styleUrl: './resource-planning.presentation.scss',
  host: { style: 'display: block; width: 100%; height: 100%; min-width: 0;' },
  templateUrl: './resource-planning.angular.html',
})
export class ResourcePlanningGanttComponent {
  readonly labels = labels;
  readonly allRoles = allRoles;
  readonly rolePickerConfig = rolePickerConfig;
  readonly changeRole = (value: unknown) => this.role.set(selectedRole(value));
  readonly viewOptions = viewOptions;
  readonly scaleOptions = scaleOptions;
  readonly capacityLegend = capacityLegend;
  readonly capacityPlugins = capacityPlugins;
  readonly capacityGridColumnSize = capacityGridColumnSize;
  readonly taskColumns = taskColumns;
  readonly taskPlugins = taskPlugins;
  readonly source = tasks.map((task) => ({ ...task }));
  readonly dependencies = dependencies;
  readonly calendars = calendars;
  readonly resources = resources;
  readonly assignments = assignments;
  readonly baselines = baselines;

  readonly view = signal<PlanningView>('resources');
  readonly scale = signal<CapacityScale>('day');
  readonly date = signal(initialDate);
  readonly role = signal('');
  readonly leveled = signal(false);
  readonly baseline = signal(false);
  readonly critical = signal(true);
  private readonly dark = signal(currentTheme().isDark());
  private readonly project = signal(createInitialProject());
  private readonly grid = viewChild<unknown, ElementRef<HTMLRevoGridElement>>(
    'taskGrid',
    { read: ElementRef },
  );

  readonly theme = computed(() => (this.dark() ? 'darkCompact' : 'compact'));
  readonly data = computed(() =>
    projectCapacity(this.project(), this.leveled()),
  );
  readonly roles = computed(() =>
    roleOptions(this.project().resources.map(({ role }) => role)),
  );
  readonly period = computed(() =>
    capacityPeriod(this.data(), this.date(), this.scale(), this.role()),
  );
  readonly columns = computed(() =>
    capacityColumns(this.period(), this.scale()),
  );
  readonly team = computed(() => [this.period().team]);
  readonly height = computed(() =>
    capacityGridHeight(this.period().rows.length, this.scale()),
  );
  readonly gantt = computed(() =>
    scheduleConfig(this.baseline(), this.critical(), this.leveled()),
  );
  readonly status = computed(() =>
    this.leveled()
      ? levelingResult(this.data().moved, this.data().conflicts)
      : '',
  );

  constructor() {
    inject(DestroyRef).onDestroy(
      observeCurrentTheme((dark) => this.dark.set(dark)),
    );
  }

  ngAfterViewInit() {
    void this.refreshProject();
  }

  readonly changeView = (value: string | number) => {
    this.view.set(value as PlanningView);
    if (value === 'resources') void this.refreshProject();
  };

  readonly changeScale = (value: string | number) =>
    this.scale.set(value as CapacityScale);

  page(direction: -1 | 1) {
    this.date.update((date) => shiftPeriod(date, this.scale(), direction));
  }

  private async refreshProject() {
    const snapshot = await readProject(this.grid()?.nativeElement);
    if (snapshot?.tasks.length) this.project.set(snapshot);
  }
}
