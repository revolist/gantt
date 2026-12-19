import type { GanttConflictFinding } from '@revolist/gantt';
import type { ErpConflict } from './erp-conflicts';

/** Present ERP-owned diagnostics through Gantt's conflict interface. */
export function toGanttFinding(
  conflict: ErpConflict,
  translate: (text: string) => string,
  action?: GanttConflictFinding['action'],
): GanttConflictFinding {
  return {
    id: conflict.id,
    taskId: conflict.operationId,
    severity: conflict.severity,
    title: translate(conflict.title),
    detail: translate(conflict.detail),
    ...(action ? { action } : {}),
  };
}
