import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Abhängigkeiten zeigen nach innen: ui → state → data → core. core kennt nur sich selbst.
const allowed = { core: ['core'], data: ['data', 'core'], state: ['state', 'data', 'core'], ui: ['ui', 'state', 'data', 'core'] };

for (const [layer, targets] of Object.entries(allowed)) {
  test(`Schicht ${layer} importiert nur ${targets.join(', ')}`, () => {
    const dir = new URL(`../src/${layer}/`, import.meta.url);
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.js'))) {
      const code = readFileSync(new URL(file, dir), 'utf8');
      for (const [, path] of code.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) {
        if (path.endsWith('.css')) continue;
        const target = path.startsWith('./') ? layer : path.match(/^\.\.\/(\w+)\//)?.[1];
        assert.ok(target && targets.includes(target), `${layer}/${file} importiert ${path}`);
      }
      if (layer !== 'ui') assert.doesNotMatch(code, /\b(document|window)\./, `${layer}/${file} nutzt DOM`);
    }
  });
}
