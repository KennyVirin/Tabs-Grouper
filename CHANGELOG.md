# Changelog

Toutes les modifications notables de ce projet sont documentées ici.

Format basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/).

---

## [2.2.0] — 2026-04-08

### Ajouté
- Profondeur de segment par site (`perSiteDepth`) — règles prioritaires sur le réglage global
- Page Options : section "Profondeur par site" avec ajout/suppression de règles

### Modifié
- `getGroupKey()` prend en compte les règles `perSiteDepth` avant la profondeur globale

---

## [2.1.0] — 2026

### Ajouté
- Annulation de la dernière action (bouton **Annuler**)
- Sauvegarde de l'ordre précédent dans `chrome.storage.session`

---

## [2.0.0] — 2026

### Ajouté
- Action **Trier** : réorganise les onglets sans créer de groupes natifs
- Action **Grouper** : réorganise + crée des groupes Chrome colorés et étiquetés
- Algorithme ancré sur la première occurrence (ni alphabétique, ni par taille)
- Séparateurs configurables — divisent la barre en zones de travail
- Page Options : profondeur de segment (1 / 2 / 3), patterns exclus, raccourci clavier
- Icône 💡 dynamique générée via `OffscreenCanvas` dans le service worker
- Raccourci clavier `Alt+Shift+T` pour déclencher Trier sans ouvrir le popup

### Modifié
- Réécriture complète en Manifest V3

---

## [1.0.0]

- Version initiale — groupement basique par hostname
