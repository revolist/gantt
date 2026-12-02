import { describe, expect, it } from 'vitest';
import reactSource from '../../../../src/examples/showcase/gantt.react.tsx?raw';
import vueSource from '../../../../src/examples/showcase/gantt.vue?raw';
import angularSource from '../../../../src/examples/showcase/gantt.angular.ts?raw';

describe('Gantt showcase framework integrations', () => {
  it.each([
    ['React', reactSource, '@revolist/react-datagrid', '<RevoGrid', '@revolist/gantt/react'],
    ['Vue', vueSource, '@revolist/vue3-datagrid', '<RevoGrid', '@revolist/gantt/vue'],
    ['Angular', angularSource, '@revolist/angular-datagrid', '<revo-grid', '@revolist/gantt/angular'],
  ])('renders the grid and toolbar through %s components', (_framework, source, wrapper, template, toolbar) => {
    expect(source).toContain(wrapper);
    expect(source).toContain(template);
    expect(source).toContain(toolbar);
    expect(source).not.toContain('mountShowcase');
    expect(source).not.toContain('document.createElement');
    expect(source).not.toContain('innerHTML');
  });
});
