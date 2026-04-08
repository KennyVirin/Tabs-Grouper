/* ─────────────────────────────────────────────────────────────────
   Tab Path Grouper — popup.js
   Dépendances chargées avant ce fichier : settings.js, utils.js
   ───────────────────────────────────────────────────────────────── */

// ── Références DOM ────────────────────────────────────────────────
const sortBtn        = document.getElementById('sortBtn');
const sortIcon       = document.getElementById('sortIcon');
const sortLabel      = document.getElementById('sortLabel');
const groupBtn       = document.getElementById('groupBtn');
const groupIcon      = document.getElementById('groupIcon');
const groupLabel     = document.getElementById('groupLabel');
const undoBtn        = document.getElementById('undoBtn');
const configBtn      = document.getElementById('configBtn');
const statusEl       = document.getElementById('status');
const previewEl      = document.getElementById('preview');
const previewList    = document.getElementById('previewList');
const previewSummary = document.getElementById('previewSummary');
const skippedInfo    = document.getElementById('skippedInfo');

// ── Restauration de l'état au réouverture du popup ────────────────
chrome.storage.session.get(['lastResult', 'canUndo'], ({ lastResult, canUndo }) => {
  if (lastResult) renderPreview(lastResult);
  if (canUndo)    undoBtn.classList.remove('hidden');
});

// ── Boutons principaux ────────────────────────────────────────────
sortBtn.addEventListener('click',   () => runAction('sort'));
groupBtn.addEventListener('click',  () => runAction('group'));
configBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());

// ── Annuler ───────────────────────────────────────────────────────
undoBtn.addEventListener('click', async () => {
  undoBtn.disabled = true;
  hideStatus();

  try {
    const { previousOrder } = await chrome.storage.session.get('previousOrder');
    if (!previousOrder || previousOrder.length === 0) {
      showStatus('Aucune action à annuler.', 'error');
      return;
    }

    const allTabs     = await chrome.tabs.query({ currentWindow: true });
    const existingIds = new Set(allTabs.map(t => t.id));
    const validOrder  = previousOrder.filter(id => existingIds.has(id));
    const pinnedCount = allTabs.filter(t => t.pinned).length;

    if (chrome.tabGroups) {
      await ungroupAllTabs(allTabs);
    }

    for (let i = 0; i < validOrder.length; i++) {
      await chrome.tabs.move(validOrder[i], { index: pinnedCount + i });
    }

    await chrome.storage.session.set({ canUndo: false, lastResult: null });
    showStatus('↩ Action annulée.', 'success');
    previewEl.classList.add('hidden');
    undoBtn.classList.add('hidden');

  } catch (err) {
    console.error('[TabPathGrouper] undo error', err);
    showStatus(`Erreur : ${err.message}`, 'error');
  } finally {
    undoBtn.disabled = false;
  }
});

// ── Action principale ─────────────────────────────────────────────
async function runAction(type) {
  setBusy(true);
  hideStatus();

  try {
    // 1. Réglages
    const settings = await loadSettings();

    // 2. Onglets de la fenêtre courante
    const allTabs     = await chrome.tabs.query({ currentWindow: true });
    const pinnedCount = allTabs.filter(t => t.pinned).length;

    // 3. Sauvegarde pour l'undo (ordre original des onglets non-épinglés)
    const previousOrder = allTabs.filter(t => !t.pinned).map(t => t.id);
    await chrome.storage.session.set({ previousOrder });

    // 4. Suppression des groupes Chrome existants avant "Grouper"
    if (type === 'group') {
      if (!chrome.tabGroups) {
        showStatus('Les groupes natifs ne sont pas supportés dans cette version de Brave.', 'error');
        return;
      }
      await ungroupAllTabs(allTabs);
    }

    // 5. Calcul de l'ordre final (algorithme ancré sur première occurrence)
    const { orderedIds, groups, stats } = buildSortedOrder(allTabs, {
      depth:            settings.segmentDepth,
      excludedPatterns: settings.excludedPatterns,
      perSiteDepth:     settings.perSiteDepth,
    });

    if (orderedIds.length === 0) {
      showStatus('Aucun onglet web à traiter.', 'error');
      return;
    }

    // 6. Déplacement des onglets
    await reorderByIds(orderedIds, pinnedCount);

    // 7. Création des groupes Chrome natifs (mode "Grouper" uniquement)
    let nativeGroupCount = 0;
    if (type === 'group') {
      nativeGroupCount = await createChromeTabGroups(groups);
    }

    // 8. Affichage du résultat
    const result = {
      type,
      nativeGroupCount,
      ...stats,
      sorted: groups.map(g => ({
        key:            g.key,
        count:          g.count,
        hasNativeGroup: type === 'group' && g.count >= 2,
      })),
    };

    await chrome.storage.session.set({ lastResult: result, canUndo: true });

    const detail = type === 'group'
      ? `${nativeGroupCount} groupe${nativeGroupCount > 1 ? 's' : ''} Chrome · ${stats.movedCount} onglets`
      : `${stats.groupCount} groupe${stats.groupCount > 1 ? 's' : ''} · ${stats.movedCount} onglets`;

    showStatus(`✓ ${type === 'sort' ? 'Tri' : 'Groupes'} — ${detail}`, 'success');
    renderPreview(result);
    undoBtn.classList.remove('hidden');

  } catch (err) {
    console.error('[TabPathGrouper]', err);
    showStatus(`Erreur : ${err.message}`, 'error');
  } finally {
    setBusy(false);
  }
}

// ── UI helpers ────────────────────────────────────────────────────

function setBusy(busy) {
  sortBtn.disabled  = busy;
  groupBtn.disabled = busy;

  // Spinner sur Trier
  const existingSpinner = sortBtn.querySelector('.spinner');
  if (busy) {
    sortIcon.textContent  = '';
    sortLabel.textContent = 'En cours…';
    if (!existingSpinner) {
      const s = document.createElement('div');
      s.className = 'spinner';
      sortBtn.insertBefore(s, sortBtn.firstChild);
    }
  } else {
    sortIcon.textContent  = '↕';
    sortLabel.textContent = 'Trier';
    if (existingSpinner) existingSpinner.remove();
  }
}

function showStatus(message, type) {
  const icon = type === 'success' ? '<span>✓</span>'
             : type === 'error'   ? '<span>✕</span>'
             : '<div class="spinner"></div>';
  statusEl.innerHTML = `${icon}<span>${escapeHtml(message)}</span>`;
  statusEl.className = `status ${type}`;
  statusEl.classList.remove('hidden');
}

function hideStatus() {
  statusEl.classList.add('hidden');
}

/**
 * Affiche la liste des groupes formés, dans l'ordre de première occurrence.
 */
function renderPreview(result) {
  const { type, groupCount, nativeGroupCount, movedCount, separatorCount, skippedCount, sorted } = result;

  const parts = [`${groupCount} groupe${groupCount > 1 ? 's' : ''}`, `${movedCount} onglets`];
  if (type === 'group' && nativeGroupCount > 0) {
    parts.push(`${nativeGroupCount} natif${nativeGroupCount > 1 ? 's' : ''}`);
  }
  previewSummary.textContent = parts.join(' · ');

  const COLORS = ['#4dabf7','#f03e3e','#fcc419','#40c057','#f783ac','#cc5de8','#22b8cf','#fd7e14','#868e96'];

  previewList.innerHTML = sorted.map(({ key, count, hasNativeGroup }, i) => {
    const slash    = key.indexOf('/');
    const hostname = key.slice(0, slash);
    const segment  = key.slice(slash);
    const isSingle = count === 1;
    const borderStyle = hasNativeGroup ? `border-left-color:${COLORS[i % COLORS.length]}` : '';
    return `
      <div class="preview-item${hasNativeGroup ? ' has-native-group' : ''}" style="${borderStyle}">
        <span class="preview-key" title="${escapeHtml(key)}">
          <span class="hostname">${escapeHtml(hostname)}</span>${escapeHtml(segment)}
        </span>
        <span class="preview-count${isSingle ? ' single' : ''}">${count}</span>
      </div>`;
  }).join('');

  const extras = [];
  if (separatorCount > 0)
    extras.push(`${separatorCount} séparateur${separatorCount > 1 ? 's' : ''} ignoré${separatorCount > 1 ? 's' : ''}`);
  if (skippedCount > 0)
    extras.push(`${skippedCount} onglet${skippedCount > 1 ? 's' : ''} non-web ignoré${skippedCount > 1 ? 's' : ''}`);

  skippedInfo.textContent = extras.join(' · ');
  skippedInfo.classList.toggle('hidden', extras.length === 0);

  previewEl.classList.remove('hidden');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
