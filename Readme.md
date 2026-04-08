# Tab Path Grouper

Extension Brave/Chrome (Manifest V3) pour organiser automatiquement les onglets par chemin URL.

---

## Problème

Travailler avec 50 à 150+ onglets ouverts rend difficile de retrouver une page, multiplie les doublons et désorganise la navigation. L'extension résout ça sans rien supprimer.

---

## Deux actions disponibles

### ↕ Trier
Réorganise les onglets de la fenêtre active : les onglets du même groupe sont placés côte à côte, dans l'ordre de leur première apparition.

### ▣ Grouper
Même réorganisation + crée des groupes natifs Brave/Chrome (colorés et étiquetés) visibles dans la barre d'onglets.

---

## Règle de groupement

**Clé = `hostname` + `Nème segment du path`** (N configurable, défaut : 2)

```
site.com/a/exemple/page1  →  clé : site.com/exemple
site.com/a/exemple/page2  →  clé : site.com/exemple
site.com/b/test/page1     →  clé : site.com/test
```

---

## Algorithme de tri — ancré sur la première occurrence

L'ordre des groupes = l'ordre de leur première apparition dans la barre. Ni alphabétique, ni par taille.

**Exemple sans séparateurs :**
```
Avant :  [ExA/1, ExA/2, TsA/1, ExB/1, ExA/3, Ts/1, Ts/3, ExA/4, Ts/2]
Après :  [ExA/1, ExA/2, ExA/3, ExA/4,  TsA/1,  ExB/1,  Ts/1, Ts/3, Ts/2]
          └─── ExA vu en 1er ───┘  └─TsA─┘  └─ExB─┘  └──── Ts ────┘
```

**Exemple avec séparateurs (YouTube, Twitter) :**
```
Avant :  [GH/repo,  Youtube★,  Notion,  GH/issues,  Twitter★,  Notion/page]
Après :  [GH/repo,  GH/issues,  Youtube★,  Notion,  Notion/page,  Twitter★]
```
★ = séparateur (ne bouge jamais)

Les séparateurs divisent la barre en zones. Chaque groupe est ancré dans la zone de sa première occurrence et y rassemble tous ses onglets.

---

## Séparateurs

Dans la page Options, tu peux définir des fragments d'URL (ex: `notion.so`, `localhost`, `mail.google`). Les onglets correspondants ne sont **jamais déplacés** — ils servent de frontières visuelles entre tes zones de travail.

---

## Installation

1. Ouvrir `brave://extensions`
2. Activer le **mode développeur**
3. Cliquer **Charger l'extension non empaquetée** → sélectionner le dossier `extension/`

---

## Options (bouton ⚙ Configurer)

| Réglage | Défaut | Description |
|---|---|---|
| Profondeur de segment | 2 | Quel segment du path utiliser comme clé (1, 2 ou 3) — réglage global |
| Profondeur par site | aucune | Règles `pattern → segment N` prioritaires sur le réglage global |
| URLs séparateurs | aucun | Fragments d'URL dont les onglets ne bougent pas |
| Raccourci clavier | `Alt+Shift+T` | Déclenche Trier sans ouvrir le popup |

### Profondeur par site

Certains sites ont une structure d'URL différente des autres. Tu peux définir une profondeur spécifique par pattern, indépendamment du réglage global.

```
Réglage global : 2
Règle : youtube.com → Seg. 1

youtube.com/watch?v=xxx   →  clé : youtube.com/watch   (toutes les vidéos ensemble)
github.com/user/repo      →  clé : github.com/repo      (profondeur globale 2)
```

---

## Comportement

- **Fenêtre active uniquement** — les autres fenêtres ne sont pas touchées
- **Onglets épinglés** — jamais déplacés
- **URLs non-web** (`chrome://`, `brave://`, `file://`) — ignorées silencieusement
- **Annuler** — restaure l'ordre exact avant la dernière action

---

## Structure du projet

```
extension/
├── manifest.json       # MV3 — permissions: tabs, tabGroups, storage
├── background.js       # Service worker : icône 💡 + raccourci clavier
├── settings.js         # Module partagé : loadSettings / saveSettings
├── utils.js            # Logique pure + helpers Chrome API
├── popup.html/css/js   # Popup (Trier, Grouper, Annuler, Configurer)
└── options.html/css/js # Page de configuration
```

---

## Roadmap

### V2 (implémenté)
- Actions Trier et Grouper distinctes
- Algorithme ancré sur première occurrence
- Séparateurs configurables
- Page Options (profondeur, exclusions, raccourci)
- Icône 💡 dynamique via OffscreenCanvas
- Annulation de la dernière action
- Profondeur de segment par site (règles prioritaires sur le réglage global)

### V3 (à venir)
- Badge sur l'icône (nombre de groupes potentiels)
- Mode multi-fenêtres optionnel
- Groupement automatique en arrière-plan
