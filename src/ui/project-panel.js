import { checkSize, parseProject, sameContent, serialize, validateProject } from '../data/file.js';
import { readForm, shownIds, toFormValues } from '../data/form.js';
import { readStored, writeStored } from '../data/storage.js';
import { createStore } from '../state/store.js';
import { element, find } from './dom.js';
import { describeProject } from './messages.js';

/**
 * @typedef {import('../data/contract.js').Project} Project
 * @typedef {import('../data/form.js').FormValues} FormValues
 */

/**
 * Bereich „Projekt“: Browserspeicher, Datei sichern, Datei laden mit Vorschau und Rückgängig.
 *
 * @param {{
 *   readValues: () => FormValues,
 *   writeValues: (values: FormValues) => void,
 *   submitValues: () => Project | null,
 * }} form submitValues prüft die Eingaben und zeigt Fehler an
 */
export function createProjectPanel({ readValues, writeValues, submitValues }) {
  const store = createStore(writeStored);
  const status = find('#project-status', HTMLElement);
  const message = find('#project-message', HTMLElement);
  const preview = find('#project-preview', HTMLElement);
  const lines = find('#preview-lines', HTMLElement);
  const fileInput = find('#project-file', HTMLInputElement);
  const loadButton = find('#project-load', HTMLButtonElement);
  const undoButton = find('#project-undo', HTMLButtonElement);

  /** @type {'saving' | 'saved' | 'failed'} */
  let storage = 'saved';
  let latestWrite = 0;
  let latestFile = 0;
  /** @type {Project | null} */
  let candidate = null;

  const isEmpty = () => Object.values(readValues()).every((value) => value.trim() === '');

  /** Zeigt das Formular genau den gespeicherten Stand? */
  function isUnchanged() {
    const { project } = store;
    if (!project) return false;
    const values = readValues();
    return Object.entries(toFormValues(project)).every(([field, value]) => (values[/** @type {keyof FormValues} */ (field)] ?? '') === value)
      || sameContent(readForm(values, project).project, project);
  }

  function refresh() {
    undoButton.hidden = !store.canUndoImport;
    status.textContent = statusText();
  }

  function statusText() {
    const { project } = store;
    if (storage === 'failed') {
      return 'Dieser Browser konnte nicht speichern. Sein Speicher ist voll oder gesperrt. Sichere dein Projekt als Datei.';
    }
    if (!project && isEmpty()) return 'Noch nichts gespeichert.';
    if (!isUnchanged()) {
      return 'Änderungen noch nicht gespeichert. Das passiert beim Prüfen oder beim Speichern als Datei.';
    }
    return storage === 'saving' ? 'Wird gespeichert …' : 'Auf diesem Gerät gespeichert.';
  }

  /** @param {string} text @param {boolean} [isError] */
  function showMessage(text, isError = false) {
    message.textContent = text;
    message.hidden = text === '';
    message.classList.toggle('error', isError);
  }

  /** Zeigt nur das Ergebnis des letzten Schreibvorgangs. @param {Promise<void>} written */
  async function track(written) {
    const id = ++latestWrite;
    storage = 'saving';
    refresh();
    let outcome = /** @type {'saved' | 'failed'} */ ('saved');
    try {
      await written;
    } catch (error) {
      console.error('Speichern im Browser fehlgeschlagen', error);
      outcome = 'failed';
    }
    if (id !== latestWrite) return;
    storage = outcome;
    refresh();
  }

  function closePreview() {
    candidate = null;
    preview.hidden = true;
  }

  find('#project-save', HTMLButtonElement).addEventListener('click', () => {
    showMessage('');
    closePreview();
    // Unverändertes bleibt wörtlich erhalten, auch wenn es enger gefasste Eingabegrenzen verletzt.
    const project = isUnchanged() ? store.project : submitValues();
    if (!project) return;
    track(store.save(project));
    // Eine Bitte, keine Garantie: Der Browser darf ablehnen, die Datei bleibt das Archiv.
    navigator.storage?.persist?.().catch((error) => console.warn('Dauerhafter Speicher abgelehnt', error));

    const name = `umzugs-check-${new Date().toLocaleDateString('sv-SE')}.json`;
    const url = URL.createObjectURL(new Blob([serialize(project)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    showMessage(`Download gestartet: ${name}`);
  });

  // Ohne `accept`: Manche Android-Apps melden JSON-Dateien mit falschem Typ, sie wären dann nicht wählbar.
  loadButton.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    // Sonst meldet der Browser dieselbe Datei beim zweiten Mal nicht.
    fileInput.value = '';
    const id = ++latestFile;
    showMessage('');
    closePreview();

    let result = checkSize(file.size);
    if (!result) {
      let bytes;
      try {
        bytes = new Uint8Array(await file.arrayBuffer());
      } catch (error) {
        console.error('Datei nicht lesbar', error);
      }
      if (id !== latestFile) return;
      if (!bytes) {
        showMessage('Die Datei konnte nicht geöffnet werden. Dein Projekt ist unverändert.', true);
        return;
      }
      result = parseProject(bytes);
    }
    if (result.error) {
      showMessage(`${result.error.message} Dein Projekt ist unverändert.`, true);
      return;
    }
    candidate = result.project;
    lines.replaceChildren(...describeProject(candidate, shownIds(candidate)).map((line) => element('p', '', line)));
    preview.hidden = false;
    preview.focus({ preventScroll: true });
    preview.scrollIntoView({ block: 'nearest' });
  });

  find('#preview-cancel', HTMLButtonElement).addEventListener('click', () => {
    closePreview();
    loadButton.focus();
  });

  find('#preview-accept', HTMLButtonElement).addEventListener('click', () => {
    if (!candidate) return;
    const project = candidate;
    closePreview();
    const written = store.importProject(project, readValues());
    writeValues(toFormValues(project));
    track(written);
    showMessage('Projekt geladen. Tippe auf „Höhe prüfen“ für das Urteil.');
    undoButton.focus();
  });

  undoButton.addEventListener('click', () => {
    const { draft, written } = store.undoImport();
    writeValues(draft);
    track(written);
    showMessage('Laden rückgängig gemacht.');
    loadButton.focus();
  });

  /** Hat die Zimmerseite inzwischen gespeichert, gilt deren Stand. Nicht gespeicherte Eingaben bleiben im Formular. */
  async function sync() {
    if (storage !== 'saved' || candidate) return;
    try {
      const stored = await readStored();
      if (stored === undefined || storage !== 'saved' || sameContent(/** @type {Project} */ (stored), store.project)) return;
      const { project } = validateProject(stored);
      if (!project) return;
      const untouched = isEmpty() || isUnchanged();
      store.restore(project);
      if (untouched) writeValues(toFormValues(project));
      refresh();
    } catch (error) {
      console.error('Browserspeicher nicht lesbar', error);
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) sync(); });

  return {
    refresh,
    get project() { return store.project; },
    /** @param {Project} project */
    save(project) { track(store.save(project)); },

    /** Holt den letzten Stand. Wer schon tippt, bevor er da ist, behält seine Eingaben. */
    async start() {
      try {
        const stored = await readStored();
        // Hat der Nutzer in der Zwischenzeit schon gespeichert, gilt das.
        if (stored !== undefined && latestWrite === 0) {
          const { project, error } = validateProject(stored);
          if (project) {
            store.restore(project);
            if (isEmpty()) writeValues(toFormValues(project));
          } else {
            showMessage(`Der gespeicherte Stand ist nicht lesbar und wird beim nächsten Speichern ersetzt. ${error.message}`, true);
          }
        }
      } catch (error) {
        console.error('Browserspeicher nicht lesbar', error);
        storage = 'failed';
      }
      refresh();
    },
  };
}
