import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Abhängigkeiten zeigen nach innen: ui → view2d, view3d → state → data → core. core kennt nur sich selbst.
const allowed = {
  core: ['core'],
  data: ['data', 'core'],
  state: ['state', 'data', 'core'],
  view2d: ['view2d', 'state', 'data', 'core'],
  view3d: ['view3d', 'state', 'data', 'core'],
  ui: ['ui', 'view2d', 'view3d', 'state', 'data', 'core'],
};

for (const [layer, targets] of Object.entries(allowed)) {
  test(`Schicht ${layer} importiert nur ${targets.join(', ')}`, () => {
    const dir = new URL(`../src/${layer}/`, import.meta.url);
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.js'))) {
      const code = readFileSync(new URL(file, dir), 'utf8');
      for (const [, path] of code.matchAll(/(?<!')\b(?:from|import)\s*\(?\s*'([^']+)'/g)) {
        if (path.endsWith('.css')) continue;
        if (layer === 'view3d' && /^three(\/|$)/.test(path)) continue;
        const target = path.startsWith('./') ? layer : path.match(/^\.\.\/(\w+)\//)?.[1];
        assert.ok(target && targets.includes(target), `${layer}/${file} importiert ${path}`);
      }
      if (!['ui', 'view2d', 'view3d'].includes(layer)) assert.doesNotMatch(code, /\b(document|window)\./, `${layer}/${file} nutzt DOM`);
    }
  });
}

test('Der Umzugs-Check lädt kein Three.js', () => {
  /** @type {Set<string>} */
  const seen = new Set();
  /** @param {URL} file */
  const visit = (file) => {
    if (seen.has(file.href)) return;
    seen.add(file.href);
    for (const [, path] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)[^;]*?'([^']+)';/gm)) {
      assert.doesNotMatch(path, /^three/, file.href);
      if (path.endsWith('.js')) visit(new URL(path, file));
    }
  };
  visit(new URL('../src/ui/main.js', import.meta.url));
  assert.ok(seen.size > 5);
});
