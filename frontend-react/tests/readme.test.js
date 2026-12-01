import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const all = { ...pkg.dependencies, ...pkg.devDependencies };
const LIBS = ['react', 'react-dom', 'react-router-dom', 'vite', 'vitest', '@testing-library/react', 'jsdom', '@fontsource/inter'];

describe('frontend-react README license table', () => {
  const readme = readFileSync(resolve(root, 'README.md'), 'utf8');
  for (const name of LIBS) {
    it(`${name} row has the pinned version and the license from node_modules`, () => {
      const license = JSON.parse(readFileSync(resolve(root, 'node_modules', name, 'package.json'), 'utf8')).license;
      const row = readme.split('\n').find((l) => l.startsWith(`| ${name} |`));
      expect(row, name).toBeDefined();
      expect(row).toContain(`| ${all[name]} |`);
      expect(row).toContain(`| ${license} |`);
      expect(row).toContain(`https://www.npmjs.com/package/${name}`);
    });
  }
});
