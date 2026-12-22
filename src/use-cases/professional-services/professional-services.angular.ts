import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  NO_ERRORS_SCHEMA,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { Legend } from '@revolist/ui/angular/legend';
import { SegmentedSwitch } from '@revolist/ui/angular/segmented-switch';
import { UiControlDirective } from '@revolist/ui/angular-control';
import '@revolist/ui/styles.css';
import { currentTheme, observeCurrentTheme } from '../../theme';
import { DeliveryCapacity } from './professional-services.capacity.angular';
import {
  createCapacity,
  firstSelection,
  readCapacity,
  resourceLegend,
  resourceRange,
  resourceSubtitle,
  type ResourceSelection,
} from './professional-services.capacity';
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
  columns,
  gridClass,
  plugins,
  scheduleConfig,
  scheduleRowSize,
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

@Component({
  selector: 'professional-services-gantt-grid',
  standalone: true,
  imports: [
    UiControlDirective,
    SegmentedSwitch,
    RevoGrid,
    DeliveryCapacity,
    Legend,
  ],
  schemas: [NO_ERRORS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./professional-services.presentation.scss'],
  templateUrl: './professional-services.angular.html',
})
export class ProfessionalServicesGanttComponent implements OnDestroy {
  @ViewChild('grid', { read: ElementRef })
  grid?: ElementRef<HTMLRevoGridElement>;
  readonly title = title;
  readonly taskSubtitle = taskSubtitle;
  readonly taskLegend = taskLegend;
  readonly resourceSubtitle = resourceSubtitle;
  readonly resourceRange = resourceRange;
  readonly resourceLegend = resourceLegend;
  readonly viewOptions = [...viewOptions];
  readonly zoomOptions = [...zoomOptions];
  readonly gridClass = gridClass;
  readonly scheduleRowSize = scheduleRowSize;
  readonly plugins = plugins;
  readonly columns = columns;
  readonly source = tasks.map((task) => ({ ...task }));
  readonly dependencies = dependencies;
  readonly calendars = calendars;
  readonly resources = resources;
  readonly assignments = assignments;
  readonly baselines = baselines;
  dark = currentTheme().isDark();
  view: DeliveryView = 'tasks';
  zoom: DeliveryZoom = 'week';
  baseline = true;
  criticalPath = true;
  gantt = scheduleConfig(true, true);
  capacity = createCapacity();
  selected: ResourceSelection = firstSelection;

  constructor(private readonly changeDetector: ChangeDetectorRef) {}

  private readonly disconnect = observeCurrentTheme((dark) => {
    this.dark = dark;
    this.changeDetector.markForCheck();
  });

  get resourcesVisible() {
    return this.view === 'resources';
  }

  changeView = async (value: string | number) => {
    this.view = value as DeliveryView;
    this.changeDetector.markForCheck();
    if (this.resourcesVisible) {
      this.capacity = await readCapacity(this.grid?.nativeElement);
      this.changeDetector.markForCheck();
    }
  };

  changeZoom = (value: string | number) => {
    this.zoom = value as DeliveryZoom;
    this.changeDetector.markForCheck();
    void zoomSchedule(this.grid?.nativeElement, this.zoom);
  };

  today() {
    if (this.resourcesVisible)
      this.selected = { ...this.selected, date: REPORT_DATE };
    else void showReportDate(this.grid?.nativeElement);
  }

  openConflict() {
    this.selected = firstSelection;
    void this.changeView('resources');
  }

  toggleBaseline() {
    this.baseline = !this.baseline;
    this.gantt = scheduleConfig(this.baseline, this.criticalPath);
  }

  toggleCriticalPath() {
    this.criticalPath = !this.criticalPath;
    this.gantt = scheduleConfig(this.baseline, this.criticalPath);
  }

  ngOnDestroy() {
    this.disconnect();
  }
}
