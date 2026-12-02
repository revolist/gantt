import { Component, NO_ERRORS_SCHEMA, ViewEncapsulation } from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { GanttPlugin, createDefaultTaskTableColumn } from '@revolist/gantt';
import { currentTheme, observeCurrentTheme } from '../../theme';
import { configureMobileGanttPanel } from '../../mobile-gantt-panel';
import {
  createGanttHorizontalBigDataSet,
  ganttHorizontalBigDataCalendars,
  ganttHorizontalBigDataConfig,
} from './gantt-horizontal-big-data-data';

@Component({
  selector: 'gantt-horizontal-big-data-grid',
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  imports: [RevoGrid],
  template: `
    <section class="gantt-horizontal-big-data-demo">
      <revo-grid
        class="gantt-horizontal-big-data-grid"
        [hideAttribution]="true"
        [theme]="theme"
        [plugins]="plugins"
        [source]="tasks"
        [columns]="columns"
        [gantt]="ganttConfig"
        [ganttDependencies]="dependencies"
        [ganttCalendars]="calendars"
        (aftergridinit)="configurePanel($event)"
      ></revo-grid>
    </section>
  `,
  styleUrls: ['./gantt-horizontal-big-data.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class GanttHorizontalBigDataGridComponent implements OnDestroy {
  private disconnectMobilePanel?: () => void;
  private readonly data = createGanttHorizontalBigDataSet();
  private readonly disconnectTheme = observeCurrentTheme((isDark) => {
    this.theme = isDark ? 'darkCompact' : 'compact';
  });

  theme = currentTheme().isDark() ? 'darkCompact' : 'compact';
  readonly plugins = [GanttPlugin];
  readonly tasks = this.data.tasks;
  readonly dependencies = this.data.dependencies;
  readonly columns = [createDefaultTaskTableColumn('name')];
  readonly ganttConfig = ganttHorizontalBigDataConfig;
  readonly calendars = ganttHorizontalBigDataCalendars;

  configurePanel(event: Event): void {
    if (!this.disconnectMobilePanel && event.target instanceof HTMLElement) {
      this.disconnectMobilePanel = configureMobileGanttPanel(
        event.target as HTMLRevoGridElement,
      );
    }
  }

  ngOnDestroy(): void {
    this.disconnectTheme();
    this.disconnectMobilePanel?.();
  }
}
