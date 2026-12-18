import React, { useEffect, useRef } from 'react';
import { RevoGrid } from '@revolist/react-datagrid';
import { mountErpCockpit } from './erp-cockpit';

export default function ErpGanttDemo() {
  const host = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const destroy = useRef<() => void>();
  function mountCockpit() {
    if (!destroy.current && host.current && panel.current) {
      destroy.current = mountErpCockpit(host.current, panel.current);
    }
  }
  useEffect(() => () => destroy.current?.(), []);

  return (
    <section ref={host}>
      <div ref={panel} className="erp-cockpit-panel">
        <RevoGrid onAftergridinit={mountCockpit} />
      </div>
    </section>
  );
}
