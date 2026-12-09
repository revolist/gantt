import type { GanttToolbarDomRenderer } from '@revolist/gantt';
import { createDropdownControl } from '@revolist/ui/dropdown/control';
import { applyControlPresentation } from '@revolist/ui/html-controls';

const taskLabelOptions = [
  { value: 'auto', label: 'Auto' },
  { value: 'inside', label: 'Inside bars' },
  { value: 'outside', label: 'Outside bars' },
  { value: 'hidden', label: 'Hidden' },
] as const;

type TaskLabelPlacement = (typeof taskLabelOptions)[number]['value'];

export const showcaseViewOptions: GanttToolbarDomRenderer = {
  mount(container, { grid }) {
    const document = container.ownerDocument;
    const options = document.createElement('div');
    options.className = 'gantt-showcase-view-options';
    const labelPlacement = document.createElement('div');
    labelPlacement.className = 'gantt-showcase-label-placement';
    const labelText = 'Task labels';
    const label = document.createElement('span');
    label.textContent = labelText;
    const readLabelPlacement = (): TaskLabelPlacement => {
      const visuals = grid.gantt?.visuals;
      return visuals?.showTaskLabels === false
        ? 'hidden'
        : (visuals?.taskLabelPlacement ?? 'inside');
    };
    const select = createDropdownControl<TaskLabelPlacement>(document, {
      source: [...taskLabelOptions],
      value: readLabelPlacement(),
      config: { ariaLabel: labelText, topLayer: true },
    });
    labelPlacement.append(label, select.element);

    select.onChange = (placement) => {
      if (!grid.gantt) {
        return;
      }

      const labelVisuals =
        placement === 'hidden'
          ? { showTaskLabels: false }
          : {
              showTaskLabels: 'tasks' as const,
              taskLabelPlacement: placement,
            };
      grid.gantt = {
        ...grid.gantt,
        visuals: { ...grid.gantt.visuals, ...labelVisuals },
      };
    };

    const navigation = document.createElement('label');
    navigation.className = 'gantt-showcase-task-navigation';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.addEventListener('change', () => {
      if (grid.gantt) {
        grid.gantt = {
          ...grid.gantt,
          showOffscreenTaskButtons: checkbox.checked,
        };
      }
    });
    navigation.append(checkbox, 'Scroll-to-task buttons');

    const update = () => {
      const placement = readLabelPlacement();
      if (select.value !== placement) {
        select.value = placement;
      }
      checkbox.checked = grid.gantt?.showOffscreenTaskButtons !== false;
    };
    options.append(labelPlacement, navigation);
    container.append(options);
    applyControlPresentation(navigation);
    update();
    return { update, destroy: () => select.destroy() };
  },
};
