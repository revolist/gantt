import '@revolist/ui/styles.css';
import {
  Component,
  NO_ERRORS_SCHEMA,
  ViewEncapsulation,
  signal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { GanttToolbar } from '@revolist/gantt/angular';
import { currentTheme, observeCurrentTheme } from '../../theme';
import { configureMobileGanttPanel } from '../../mobile-gantt-panel';
import { createGanttShowcaseState } from './gantt-showcase-state';

@Component({
  selector: 'gantt-showcase-grid',
  standalone: true,
  host: {
    class: 'gantt-showcase-angular-host',
  },
  schemas: [NO_ERRORS_SCHEMA],
  imports: [RevoGrid, GanttToolbar],
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./gantt.scss'],
  template: `
    <section
      class="gantt-showcase-shell grow h-full"
      [class.gantt-showcase-shell--dark]="isDark()"
      [class.gantt-showcase-shell--light]="!isDark()"
    >
      <div class="gantt-showcase-controls">
        @if (grid(); as element) {
          <revo-gantt-toolbar [grid]="element" [options]="state.toolbarOptions" />
        }
      </div>
      <revo-grid
        class="gantt-showcase-grid"
        [theme]="isDark() ? 'darkCompact' : 'compact'"
        [readonly]="false"
        [range]="true"
        [resize]="true"
        [rowSize]="42"
        [rowHeaders]="false"
        [hideAttribution]="true"
        [autoSizeColumn]="false"
        [plugins]="state.plugins"
        [hideColumns]="state.hiddenColumns"
        [columns]="state.columns"
        [gantt]="state.gantt"
        [ganttDependencies]="state.dependencies"
        [ganttCalendars]="state.calendars"
        [ganttResources]="state.resources"
        [ganttAssignments]="state.assignments"
        [ganttBaselines]="state.baselines"
        [source]="state.source"
        (aftergridinit)="connectGrid($event)"
      ></revo-grid>
    </section>
  `,
})
export class GanttShowcaseGridComponent implements OnDestroy {
  readonly state = createGanttShowcaseState();
  readonly isDark = signal(currentTheme().isDark());
  readonly grid = signal<HTMLRevoGridElement | null>(null);

  private readonly disconnectTheme = observeCurrentTheme((dark) => {
    this.isDark.set(dark);
  });
  private disconnectMobilePanel?: () => void;

  connectGrid(event: Event): void {
    const element = event.target as HTMLRevoGridElement;
    if (this.grid() === element) return;
    this.disconnectMobilePanel?.();
    this.grid.set(element);
    this.disconnectMobilePanel = configureMobileGanttPanel(element);
  }

  ngOnDestroy(): void {
    this.disconnectTheme();
    this.disconnectMobilePanel?.();
  }
}
