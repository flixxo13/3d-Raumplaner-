import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import Ajv from 'ajv';
import standaloneCode from 'ajv/dist/standalone/index.js';

// Übersetzt das Schema vorab in eine Prüffunktion. Die fertige Seite braucht dadurch weder
// die Ajv-Bibliothek noch `eval`. Nach jeder Änderung am Schema: npm run schema
const schemaFile = new URL('../src/data/project.schema.json', import.meta.url);
export const outputFile = new URL('../src/data/validate.generated.js', import.meta.url);

export function buildValidator() {
  // unicode: false zählt Zeichen über `length`, sonst bräuchte die Seite eine Ajv-Hilfsdatei.
  const ajv = new Ajv({ code: { source: true, esm: true, lines: true }, unicode: false, logger: false });
  const code = standaloneCode(ajv, ajv.compile(JSON.parse(readFileSync(schemaFile, 'utf8'))));
  if (code.includes('require(')) throw new Error('Die Prüffunktion braucht eine Ajv-Hilfsdatei.');
  return `// @ts-nocheck\n// Erzeugt aus project.schema.json mit „npm run schema“. Nicht von Hand ändern.\n${code}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(outputFile, buildValidator());
