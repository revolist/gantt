import {
  Component,
  ElementRef,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import { mountErpCockpit } from './erp-cockpit';

@Component({
  selector: 'erp-gantt-grid',
  standalone: true,
  imports: [RevoGrid],
  encapsulation: ViewEncapsulation.None,
  host: { class: 'erp-cockpit-angular-host' },
  template: `
    <section #host>
      <div #panel class="erp-cockpit-panel">
        <revo-grid (aftergridinit)="mountCockpit()"></revo-grid>
      </div>
    </section>
  `,
})
export class ErpGanttComponent implements OnDestroy {
  @ViewChild('host', { static: true }) private host!: ElementRef<HTMLElement>;
  @ViewChild('panel', { static: true }) private panel!: ElementRef<HTMLElement>;
  private destroy?: () => void;

  mountCockpit() {
    this.destroy ??= mountErpCockpit(
      this.host.nativeElement,
      this.panel.nativeElement,
    );
  }

  ngOnDestroy() {
    this.destroy?.();
  }
}
