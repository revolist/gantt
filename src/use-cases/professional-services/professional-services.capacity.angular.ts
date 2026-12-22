import {
  Component,
  ElementRef,
  ViewChild,
  EventEmitter,
  Input,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import { RevoGrid } from '@revolist/angular-datagrid';
import type { FocusAfterRenderEvent } from '@revolist/revogrid';
import {
  bookingGridRendered,
  capacityColumns,
  focusBooking,
  focusedBooking,
} from './professional-services.capacity-grid';
import {
  capacityDetails,
  type Capacity,
  type ResourceSelection,
} from './professional-services.capacity';

@Component({
  selector: 'helio-capacity',
  standalone: true,
  imports: [RevoGrid],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './professional-services.capacity.angular.html',
})
export class DeliveryCapacity {
  @ViewChild('grid', { read: ElementRef })
  grid?: ElementRef<HTMLRevoGridElement>;
  @Input({ required: true }) dark = false;
  @Input({ required: true }) capacity!: Capacity;
  @Input({ required: true }) selected!: ResourceSelection;
  @Output() readonly select = new EventEmitter<ResourceSelection>();
  readonly columns = capacityColumns;
  readonly bookingGridRendered = bookingGridRendered;

  ngAfterViewInit() {
    this.ngOnChanges();
  }

  ngOnChanges() {
    void focusBooking(this.grid?.nativeElement, this.capacity, this.selected);
  }

  handleFocus(event: CustomEvent<FocusAfterRenderEvent>) {
    const selection = focusedBooking(event.detail);
    if (selection) this.select.emit(selection);
  }

  get detail() {
    return capacityDetails(this.capacity, this.selected);
  }
}
