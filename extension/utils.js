/**
 * utils.js — Logique pure + helpers Chrome API
 * Utilisable depuis popup.js et background.js (importScripts).
 */

// ── Couleurs disponibles pour les groupes Chrome ──────────────────────────────
const GROUP_COLORS = [
  'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange', 'grey',
];

// ── Clé de groupement ─────────────────────────────────────────────────────────

/**
 * Extrait la clé de groupement depuis une URL.
 * Clé = hostname + "/" + segment à la profondeur demandée.
 * Si une règle perSiteRules correspond à l'URL, sa profondeur est prioritaire.
 * Retourne null pour les URLs non-web (chrome://, brave://, file://, etc.)
 *
 * @param {string} url
 * @param {1|2|3} depth - profondeur globale (défaut: 2)
 * @param {Array<{ pattern: string, depth: 1|2|3 }>} perSiteRules - règles par site
 * @returns {string|null}
 */
function getGroupKey(url, depth = 2, perSiteRules = []) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const rule = perSiteRules.find(r => r.pattern && url.includes(r.pattern));
    const effectiveDepth = rule ? rule.depth : depth;
    const parts = u.pathname.split('/').filter(Boolean);
    const segment = parts[effectiveDepth - 1] ?? 'root';
    return `${u.hostname}/${segment}`;
  } catch {
    return null;
  }
}

// ── Exclusion (séparateurs) ───────────────────────────────────────────────────

/**
 * Vérifie si une URL correspond à l'un des patterns exclus.
 * Correspondance : l'URL contient-elle le pattern ?
 *
 * @param {string} url
 * @param {string[]} patterns
 * @returns {boolean}
 */
function isExcluded(url, patterns) {
  if (!patterns || patterns.length === 0) return false;
  return patterns.some(p => p && url.includes(p));
}

// ── Algorithme principal : ancrage sur première occurrence ────────────────────

/**
 * Construit l'ordre final des onglets.
 *
 * Principe :
 *   - Les séparateurs (patterns exclus) agissent comme des murs fixes.
 *   - Ils découpent la barre d'onglets en segments.
 *   - Chaque groupe a un "segment d'origine" = le segment où son premier
 *     onglet apparaît.
 *   - Tous les onglets d'un groupe sont rassemblés dans leur segment d'origine.
 *   - L'ordre des groupes dans un segment = ordre de première apparition
 *     (ni alphabétique, ni par taille).
 *   - L'ordre des onglets au sein d'un groupe = ordre d'apparition original.
 *
 * Exemple sans séparateurs :
 *   [ExA/1, ExA/2, TsA/1, ExB/1, ExA/3, Ts/1, Ts/3, ExA/4, Ts/2]
 *   → [ExA/1, ExA/2, ExA/3, ExA/4, TsA/1, ExB/1, Ts/1, Ts/3, Ts/2]
 *
 * Exemple avec séparateurs (YouTube, Twitter) :
 *   [GH/repo, Youtube(sep), Notion, GH/issues, Twitter(sep), Notion/page]
 *   → [GH/repo, GH/issues, Youtube, Notion, Notion/page, Twitter]
 *
 * @param {chrome.tabs.Tab[]} tabs - tous les onglets de la fenêtre
 * @param {{ depth?: number, excludedPatterns?: string[] }} opts
 * @returns {{
 *   orderedIds: number[],
 *   groups: Array<{ key: string, tabIds: number[], count: number }>,
 *   stats: { groupCount: number, movedCount: number, separatorCount: number, skippedCount: number }
 * }}
 */
function buildSortedOrder(tabs, { depth = 2, excludedPatterns = [], perSiteDepth = [] } = {}) {
  // ── Classi­fication des onglets ──────────────────────────────────────────
  const isSep = tab => !!(tab.url && isExcluded(tab.url, excludedPatterns));
  const isReg = tab => !isSep(tab) && getGroupKey(tab.url, depth, perSiteDepth) !== null;

  const unpinned = tabs.filter(t => !t.pinned);
  let skippedCount = 0;

  // ── Découpage en segments séparés par les séparateurs ────────────────────
  // segments[i] : onglets réguliers dans la i-ème zone
  // separators  : onglets-séparateurs dans l'ordre d'apparition
  const segments   = [];
  const separators = [];
  let current      = [];

  for (const tab of unpinned) {
    if (isSep(tab)) {
      segments.push(current);
      separators.push(tab);
      current = [];
    } else if (isReg(tab)) {
      current.push(tab);
    } else {
      skippedCount++;
    }
  }
  segments.push(current); // dernier segment (après le dernier séparateur)

  // ── Première occurrence de chaque groupe ─────────────────────────────────
  // On parcourt les segments dans l'ordre → la Map conserve l'ordre d'insertion,
  // donc l'ordre des groupes = strictement l'ordre d'apparition dans la liste.
  const groupHomeSegment = new Map(); // key → segmentIndex
  const groupTabsList    = new Map(); // key → Tab[] (dans l'ordre original)

  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    for (const tab of segments[segIdx]) {
      const key = getGroupKey(tab.url, depth, perSiteDepth);
      if (!groupHomeSegment.has(key)) {
        groupHomeSegment.set(key, segIdx);
        groupTabsList.set(key, []);
      }
      groupTabsList.get(key).push(tab);
    }
  }

  // ── Reconstruction de chaque segment ─────────────────────────────────────
  // Pour chaque segment, on y place les tabs de tous les groupes dont
  // la première occurrence est dans ce segment.
  // L'ordre des groupes = l'ordre d'insertion dans groupHomeSegment (= première occurrence).
  const newSegments = segments.map((_, segIdx) => {
    const result = [];
    for (const [key, homeIdx] of groupHomeSegment.entries()) {
      if (homeIdx === segIdx) {
        result.push(...groupTabsList.get(key));
      }
    }
    return result;
  });

  // ── Ordre final : seg[0] + sep[0] + seg[1] + sep[1] + ... ───────────────
  const orderedTabs = [];
  for (let i = 0; i < newSegments.length; i++) {
    orderedTabs.push(...newSegments[i]);
    if (i < separators.length) orderedTabs.push(separators[i]);
  }

  // ── Groupes dans l'ordre de première occurrence (pour Chrome tab groups) ─
  const groups = [...groupHomeSegment.keys()].map(key => ({
    key,
    tabIds: groupTabsList.get(key).map(t => t.id),
    count:  groupTabsList.get(key).length,
  }));

  return {
    orderedIds: orderedTabs.map(t => t.id),
    groups,
    stats: {
      groupCount:     groupHomeSegment.size,
      movedCount:     orderedTabs.length,
      separatorCount: separators.length,
      skippedCount,
    },
  };
}

// ── Réorganisation ────────────────────────────────────────────────────────────

/**
 * Déplace les onglets vers les positions cibles de manière séquentielle.
 * Les appels séquentiels (await) garantissent la cohérence des index Chrome.
 *
 * @param {number[]} orderedIds - IDs dans l'ordre final souhaité
 * @param {number} startIndex   - index de départ (nombre d'onglets épinglés)
 * @returns {Promise<void>}
 */
async function reorderByIds(orderedIds, startIndex = 0) {
  for (let i = 0; i < orderedIds.length; i++) {
    await chrome.tabs.move(orderedIds[i], { index: startIndex + i });
  }
}

// ── Groupes Chrome natifs ─────────────────────────────────────────────────────

/**
 * Supprime tous les groupes Chrome existants dans la fenêtre courante.
 *
 * @param {chrome.tabs.Tab[]} allTabs
 * @returns {Promise<void>}
 */
async function ungroupAllTabs(allTabs) {
  const grouped = allTabs.filter(t => !t.pinned && t.groupId !== -1);
  if (grouped.length > 0) {
    await chrome.tabs.ungroup(grouped.map(t => t.id));
  }
}

/**
 * Crée les groupes natifs Chrome/Brave pour les groupes de 2 onglets ou plus.
 * Les groupes à un seul onglet restent non-groupés.
 *
 * @param {Array<{ key: string, tabIds: number[], count: number }>} groups
 * @returns {Promise<number>} nombre de groupes natifs créés
 */
async function createChromeTabGroups(groups) {
  let colorIdx  = 0;
  let groupCount = 0;

  for (const { key, tabIds, count } of groups) {
    if (count < 2) continue;

    const groupId = await chrome.tabs.group({ tabIds });

    // Label = uniquement le segment (sans hostname) pour économiser l'espace
    const slash = key.indexOf('/');
    const label = key.slice(slash + 1);

    await chrome.tabGroups.update(groupId, {
      title: label,
      color: GROUP_COLORS[colorIdx % GROUP_COLORS.length],
    });
    colorIdx++;
    groupCount++;
  }

  return groupCount;
}
