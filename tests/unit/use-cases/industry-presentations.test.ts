import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const industries = [
  'erp',
  'professional-services',
  'construction',
  'manufacturing',
  'resource-planning',
  'internal-tools',
] as const;

const useCasesRoot = resolve(process.cwd(), 'src/use-cases');
const sharedSource = readFileSync(
  resolve(useCasesRoot, 'shared/industry-use-case.scss'),
  'utf8',
);

describe('industry showcase presentation contract', () => {
  it('loads only the common shell and local presentation from each industry entry', () => {
    expect(sharedSource).not.toContain('.presentation');

    const sources = industries.map((industry) => {
      const relativePath = `./${industry}/${industry}.presentation.scss`;
      const source = readFileSync(resolve(useCasesRoot, relativePath), 'utf8');
      const entries = [
        `${industry}.ts`,
        `${industry}.react.tsx`,
        `${industry}.vue`,
        `${industry}.angular.ts`,
      ].map((file) =>
        readFileSync(resolve(useCasesRoot, industry, file), 'utf8'),
      );

      if (industry === 'erp') {
        const cockpit = readFileSync(
          resolve(useCasesRoot, 'erp/erp-cockpit.ts'),
          'utf8',
        );
        expect(entries.every((entry) => entry.includes('./erp-cockpit'))).toBe(
          true,
        );
        expect(cockpit).toContain('@revolist/ui/styles.css');
        expect(cockpit).toContain('./erp.presentation.scss');
        expect(source).toContain('.erp-cockpit-toolbar');
        return source;
      }

      for (const entry of entries) {
        expect(entry).toContain('industry-use-case.scss');
        expect(entry).toContain(`${industry}.presentation.scss`);
        expect(entry.match(/\.presentation\.scss/g)).toHaveLength(1);
      }
      expect(source).toContain(`.industry-gantt-shell--${industry}`);
      expect(source).toContain('.industry-gantt-header');
      expect(source).toContain('.industry-gantt-metrics');
      expect(source).toContain('.industry-gantt-toolbar');
      return source;
    });

    expect(new Set(sources).size).toBe(industries.length);
  });
  it('hides the tree toggle in the construction grid', () => {
    const source = readFileSync(
      resolve(useCasesRoot, 'construction/construction.presentation.scss'),
      'utf8',
    );
    expect(source).toContain('.industry-gantt-grid .tree-toggle {');
    expect(source).toContain('display: none');
  });
  it('retains the resource capacity and overallocation markers', () => {
    const source = readFileSync(
      resolve(
        useCasesRoot,
        'resource-planning/resource-planning.presentation.scss',
      ),
      'utf8',
    );
    expect(source).toContain('.gantt-resource-capacity-line {');
    expect(source).toContain('.gantt-resource-load--overallocated {');
  });
});
