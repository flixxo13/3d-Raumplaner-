import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

/** @param {string} name */
const page = (name) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  // Relative Pfade: Die Seite läuft so auch in einem Unterordner.
  base: './',
  build: {
    // Three.js liegt in einer eigenen Datei, die nur die 3D-Seiten laden.
    chunkSizeWarningLimit: 700,
    rolldownOptions: { input: [page('index.html'), page('zimmer.html'), page('raum.html')] },
  },
});
