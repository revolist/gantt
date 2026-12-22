import React, { useEffect, useRef } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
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

interface CapacityProps {
  dark: boolean;
  capacity: Capacity;
  selected: ResourceSelection;
  onSelect: (selection: ResourceSelection) => void;
}

export function DeliveryCapacity(props: CapacityProps) {
  const detail = capacityDetails(props.capacity, props.selected);
  const grid = useRef<HTMLRevoGridElement>(null);
  useEffect(() => {
    void focusBooking(grid.current, props.capacity, props.selected);
  }, [props.capacity, props.selected]);
  return (
    <div className="helio-resources" aria-label="Resource planning">
      <RevoGrid
        ref={grid}
        className="helio-capacity-grid cell-border"
        theme={props.dark ? 'darkCompact' : 'compact'}
        columns={capacityColumns}
        source={props.capacity}
        rowSize={45}
        readonly
        hideAttribution
        stretch="all"
        aria-label="Daily consultant bookings"
        onAftergridrender={bookingGridRendered}
        onAfterfocus={({ detail }) => {
          const selected = focusedBooking(detail);
          if (selected) props.onSelect(selected);
        }}
      />
      <div className="helio-breakdown" aria-live="polite">
        <div className="helio-selected">
          <span>Selected day</span>
          <strong>
            <img className="helio-avatar" src={detail.portrait} alt="" />
            {detail.name}
          </strong>
          <span
            className={detail.overloaded ? 'helio-status--risk' : undefined}
          >
            {detail.total}
          </span>
        </div>
        <div className="helio-assignments">
          {!detail.items.length && (
            <p>No assignments on this day. Free for new work.</p>
          )}
          {detail.items.map((item) => (
            <div key={item.id} className="helio-assignment">
              <i className="helio-dot" data-tone={item.tone} />
              <span>
                {item.task}
                <span className="helio-secondary"> · {item.role}</span>
              </span>
              <span className="helio-secondary">{item.client}</span>
              <span className="helio-secondary">{item.dates}</span>
              <span>{item.load}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
