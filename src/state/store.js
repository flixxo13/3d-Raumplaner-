import { sameContent } from '../data/file.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/form.js').FormValues} FormValues
 */

/**
 * Einziger Besitzer des Projektstands. Ein Projekt wird immer als Ganzes ersetzt.
 * Der Import merkt sich auch die noch nicht gespeicherten Eingaben, damit „Rückgängig“ sie zurückholt.
 *
 * @param {(project: Project | null) => Promise<void>} write speichert dauerhaft
 */
export function createStore(write) {
  /** @type {Project | null} */
  let project = null;
  /** @type {{ project: Project | null, draft: FormValues } | null} */
  let beforeImport = null;

  return {
    get project() { return project; },
    get canUndoImport() { return beforeImport !== null; },

    /** Übernimmt den Stand, der schon gespeichert ist. @param {Project} stored */
    restore(stored) {
      project = stored;
      beforeImport = null;
    },

    /** @param {Project} next */
    save(next) {
      if (!sameContent(project, next)) beforeImport = null;
      project = next;
      return write(project);
    },

    /** @param {Project} next bereits geprüft @param {FormValues} draft */
    importProject(next, draft) {
      beforeImport = { project, draft };
      project = next;
      return write(project);
    },

    /** @returns {{ draft: FormValues, written: Promise<void> }} */
    undoImport() {
      if (!beforeImport) throw new Error('Es gibt keinen Import zum Zurücknehmen.');
      const { draft } = beforeImport;
      ({ project } = beforeImport);
      beforeImport = null;
      return { draft, written: write(project) };
    },
  };
}
