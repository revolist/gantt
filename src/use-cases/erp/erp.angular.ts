import {
  Component,
  ElementRef,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import type { AfterViewInit, OnDestroy } from '@angular/core';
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
        <revo-grid></revo-grid>
      </div>
    </section>
  `,
})
export class ErpGanttComponent implements AfterViewInit, OnDestroy {
  @ViewChild('host', { static: true }) private host!: ElementRef<HTMLElement>;
  @ViewChild('panel', { static: true }) private panel!: ElementRef<HTMLElement>;
  private destroy?: () => void;

  ngAfterViewInit() {
    this.destroy = mountErpCockpit(
      this.host.nativeElement,
      this.panel.nativeElement,
    );
  }

  ngOnDestroy() {
    this.destroy?.();
  }
}
