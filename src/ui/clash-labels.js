import { element } from './dom.js';
import { describeClash } from './planner-messages.js';

/** @typedef {import('../core/stuck.js').Clash} Clash */

/** Abstand zum Bildrand und zwischen zwei Schildern, in CSS-Pixeln. */
const GAP_PX = 4;

/**
 * Schilder mit Zeichen und Text über dem Bild, je Stelle eines, an der ein Möbel in etwas steckt.
 * @param {HTMLElement} layer
 */
export function createClashLabels(layer) {
  /** Schilder werden wiederverwendet. Die Größe wird nur bei neuem Text gemessen, das spart beim Ziehen Zeit. @type {{ node: HTMLElement, words: HTMLElement, text: string, width: number, height: number }[]} */
  const labels = [];

  return {
    /**
     * @param {readonly Clash[]} clashes @param {(at: [number, number, number]) => [number, number] | null} toScreen
     * @param {{ width: number, height: number }} screen
     */
    place(clashes, toScreen, { width, height }) {
      while (labels.length < clashes.length) {
        const node = element('span', 'clash', '');
        const words = element('span', '', '');
        node.append(element('b', '', '✕'), words);
        layer.append(node);
        labels.push({ node, words, text: '', width: 0, height: 0 });
      }
      /** @type {{ x: number, y: number, width: number, height: number }[]} */
      const taken = [];
      labels.forEach((label, i) => {
        const at = clashes[i] ? toScreen(clashes[i].at) : null;
        label.node.hidden = !at || at[0] < 0 || at[0] > width || at[1] < 0 || at[1] > height;
        if (!at || label.node.hidden) return;
        const text = describeClash(clashes[i].finding);
        if (text !== label.text) {
          label.words.textContent = label.text = text;
          [label.width, label.height] = [label.node.offsetWidth, label.node.offsetHeight];
        }
        const x = Math.max(GAP_PX, Math.min(width - label.width - GAP_PX, at[0] - label.width / 2));
        let y = at[1] - label.height / 2;
        // Von oben nach unten ausweichen, damit kein Schild ein anderes verdeckt.
        for (const other of [...taken].sort((a, b) => a.y - b.y)) {
          const apart = x >= other.x + other.width || other.x >= x + label.width || y >= other.y + other.height + GAP_PX || other.y >= y + label.height + GAP_PX;
          if (!apart) y = other.y + other.height + GAP_PX;
        }
        taken.push({ x, y, width: label.width, height: label.height });
        label.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
    },
  };
}
