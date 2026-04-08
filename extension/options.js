/* ─────────────────────────────────────────────────────────────────
   Tab Path Grouper — options.js
   Dépendances chargées avant ce fichier : settings.js
   ───────────────────────────────────────────────────────────────── */

let currentSettings = { ...DEFAULT_SETTINGS };

// ── Refs DOM ──────────────────────────────────────────────────────
const depthRadios      = document.querySelectorAll('input[name="depth"]');
const patternInput     = document.getElementById('patternInput');
const addBtn           = document.getElementById('addBtn');
const patternList      = document.getElementById('patternList');
const emptyHint        = document.getElementById('emptyHint');
const sitePatternInput = document.getElementById('sitePatternInput');
const siteDepthSelect  = document.getElementById('siteDepthSelect');
const addSiteRuleBtn   = document.getElementById('addSiteRuleBtn');
const siteRuleList     = document.getElementById('siteRuleList');
const siteEmptyHint    = document.getElementById('siteEmptyHint');
const saveStatus       = document.getElementById('saveStatus');
const openShortcutsBtn = document.getElementById('openShortcutsBtn');

// ── Initialisation ────────────────────────────────────────────────
(async () => {
  currentSettings = await loadSettings();
  applyToUI(currentSettings);
})();

// ── Profondeur de segment ─────────────────────────────────────────
depthRadios.forEach(radio => {
  radio.addEventListener('change', async () => {
    currentSettings.segmentDepth = parseInt(radio.value, 10);
    highlightDepthExample(currentSettings.segmentDepth);
    await persist();
  });
});

// ── Règles par site ───────────────────────────────────────────────
addSiteRuleBtn.addEventListener('click', addSiteRule);
sitePatternInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addSiteRule();
});

function addSiteRule() {
  const raw   = sitePatternInput.value.trim();
  const depth = parseInt(siteDepthSelect.value, 10);
  if (!raw) return;

  // Déduplication sur le pattern
  if (currentSettings.perSiteDepth.some(r => r.pattern === raw)) {
    sitePatternInput.value = '';
    return;
  }

  currentSettings.perSiteDepth.push({ pattern: raw, depth });
  sitePatternInput.value = '';
  siteDepthSelect.value  = '2';
  renderSiteRuleList();
  persist();
}

function removeSiteRule(index) {
  currentSettings.perSiteDepth.splice(index, 1);
  renderSiteRuleList();
  persist();
}

// ── Ajout d'un pattern ────────────────────────────────────────────
addBtn.addEventListener('click', addPattern);
patternInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addPattern();
});

function addPattern() {
  const raw = patternInput.value.trim();
  if (!raw) return;

  // Déduplication
  if (currentSettings.excludedPatterns.includes(raw)) {
    patternInput.value = '';
    return;
  }

  currentSettings.excludedPatterns.push(raw);
  patternInput.value = '';
  renderPatternList();
  persist();
}

function removePattern(index) {
  currentSettings.excludedPatterns.splice(index, 1);
  renderPatternList();
  persist();
}

// ── Raccourci clavier ─────────────────────────────────────────────
openShortcutsBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: 'brave://extensions/shortcuts' });
});

// ── Persistance ───────────────────────────────────────────────────
async function persist() {
  await saveSettings(currentSettings);
  flashSaved();
}

let saveTimer;
function flashSaved() {
  saveStatus.classList.remove('hidden');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveStatus.classList.add('hidden'), 2000);
}

// ── Rendu UI ──────────────────────────────────────────────────────
function applyToUI(settings) {
  // Sélectionne le bon radio
  depthRadios.forEach(r => {
    r.checked = parseInt(r.value, 10) === settings.segmentDepth;
  });
  highlightDepthExample(settings.segmentDepth);
  renderSiteRuleList();
  renderPatternList();
}

function renderSiteRuleList() {
  const rules = currentSettings.perSiteDepth;

  siteEmptyHint.classList.toggle('hidden', rules.length > 0);

  siteRuleList.innerHTML = rules.map((r, i) => `
    <li class="pattern-item">
      <span class="pattern-text">${escapeHtml(r.pattern)}</span>
      <span class="rule-depth rule-depth-${r.depth}">Seg. ${r.depth}</span>
      <button class="btn btn-danger" data-site-index="${i}" title="Supprimer">✕</button>
    </li>
  `).join('');

  siteRuleList.querySelectorAll('button[data-site-index]').forEach(btn => {
    btn.addEventListener('click', () => removeSiteRule(parseInt(btn.dataset.siteIndex, 10)));
  });
}

function highlightDepthExample(depth) {
  // ex1 = seg 1 (orange), ex2 = seg 2 (bleu), ex3 = seg 3 (violet)
  document.getElementById('ex1').classList.toggle('active-depth', depth === 1);
  document.getElementById('ex2').classList.toggle('active-depth', depth === 2);
  document.getElementById('ex3').classList.toggle('active-depth', depth === 3);
}

function renderPatternList() {
  const patterns = currentSettings.excludedPatterns;

  emptyHint.classList.toggle('hidden', patterns.length > 0);

  patternList.innerHTML = patterns.map((p, i) => `
    <li class="pattern-item">
      <span class="pattern-text">${escapeHtml(p)}</span>
      <button class="btn btn-danger" data-index="${i}" title="Supprimer">✕</button>
    </li>
  `).join('');

  patternList.querySelectorAll('button[data-index]').forEach(btn => {
    btn.addEventListener('click', () => removePattern(parseInt(btn.dataset.index, 10)));
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
