/**
 * settings.js — Gestion des réglages persistants (chrome.storage.sync)
 * Utilisable dans popup.js, options.js et background.js (via importScripts).
 */

const SETTINGS_KEY = 'tpg_settings';

const DEFAULT_SETTINGS = {
  segmentDepth: 2,         // 1 | 2 | 3 — quel segment de path utiliser comme clé
  excludedPatterns: [],    // string[] — fragments d'URL dont les onglets ne bougent pas
  perSiteDepth: [],        // { pattern: string, depth: 1|2|3 }[] — profondeur par site
};

/**
 * Charge les réglages depuis chrome.storage.sync.
 * @returns {Promise<typeof DEFAULT_SETTINGS>}
 */
function loadSettings() {
  return new Promise(resolve => {
    chrome.storage.sync.get(SETTINGS_KEY, result => {
      resolve({ ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] || {}) });
    });
  });
}

/**
 * Sauvegarde les réglages dans chrome.storage.sync.
 * @param {Partial<typeof DEFAULT_SETTINGS>} settings
 * @returns {Promise<void>}
 */
function saveSettings(settings) {
  return new Promise(resolve => {
    chrome.storage.sync.set({ [SETTINGS_KEY]: settings }, resolve);
  });
}
