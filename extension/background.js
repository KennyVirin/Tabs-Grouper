/**
 * background.js — Service Worker MV3
 *
 * Responsabilités :
 *   1. Dessiner et appliquer l'icône ampoule 💡 via OffscreenCanvas
 *   2. Écouter la commande clavier "sort-tabs" et trier sans ouvrir le popup
 */

importScripts('settings.js', 'utils.js');

// ── Icône ampoule ─────────────────────────────────────────────────────────────

function drawLightbulb(size) {
  const canvas = new OffscreenCanvas(size, size);
  const ctx    = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  // Fond circulaire sombre
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#1a1b1e';
  ctx.fill();
  // Emoji ampoule centré
  ctx.font          = `${Math.floor(size * 0.72)}px serif`;
  ctx.textAlign     = 'center';
  ctx.textBaseline  = 'middle';
  ctx.fillText('💡', size / 2, size / 2 + size * 0.04);
  return ctx.getImageData(0, 0, size, size);
}

function applyIcon() {
  try {
    chrome.action.setIcon({
      imageData: {
        16:  drawLightbulb(16),
        32:  drawLightbulb(32),
        48:  drawLightbulb(48),
        128: drawLightbulb(128),
      },
    });
  } catch (err) {
    console.warn('[TabPathGrouper] setIcon failed:', err.message);
  }
}

chrome.runtime.onInstalled.addListener(applyIcon);
chrome.runtime.onStartup.addListener(applyIcon);

// ── Commande clavier : trier sans ouvrir le popup ─────────────────────────────

chrome.commands.onCommand.addListener(async command => {
  if (command !== 'sort-tabs') return;

  try {
    const settings    = await loadSettings();
    const allTabs     = await chrome.tabs.query({ currentWindow: true });
    const pinnedCount = allTabs.filter(t => t.pinned).length;

    const { orderedIds } = buildSortedOrder(allTabs, {
      depth:            settings.segmentDepth,
      excludedPatterns: settings.excludedPatterns,
      perSiteDepth:     settings.perSiteDepth,
    });

    if (orderedIds.length === 0) return;

    // Sauvegarde pour l'undo via popup
    const previousOrder = allTabs.filter(t => !t.pinned).map(t => t.id);
    await chrome.storage.session.set({ previousOrder, canUndo: true, lastResult: null });

    await reorderByIds(orderedIds, pinnedCount);

  } catch (err) {
    console.error('[TabPathGrouper] sort-tabs command error:', err);
  }
});
