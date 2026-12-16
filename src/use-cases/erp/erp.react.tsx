import React, { useEffect, useRef } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import { mountErpCockpit } from './erp-cockpit';

export default function ErpGanttDemo() {
  const host = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (host.current && panel.current)
      return mountErpCockpit(host.current, panel.current);
  }, []);

  return (
    <section ref={host}>
      <div ref={panel} className="erp-cockpit-panel">
        <RevoGrid />
      </div>
    </section>
  );
}
