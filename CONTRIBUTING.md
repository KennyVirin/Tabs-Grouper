# Contributing to Tab Path Grouper

Merci de l'intérêt pour le projet ! Voici comment contribuer.

---

## Avant de commencer

- Vérifie qu'une [issue](../../issues) similaire n'existe pas déjà
- Pour les changements importants, ouvre une issue d'abord pour en discuter

---

## Workflow

1. **Fork** le repo
2. Crée une branche depuis `main` :
   ```bash
   git checkout -b feat/ma-fonctionnalite
   # ou
   git checkout -b fix/mon-correctif
   ```
3. Fais tes modifications
4. Teste manuellement l'extension dans Brave/Chrome (voir ci-dessous)
5. Ouvre une **Pull Request** vers `main`

---

## Conventions de nommage des branches

| Préfixe | Usage |
|---------|-------|
| `feat/` | Nouvelle fonctionnalité |
| `fix/` | Correctif de bug |
| `chore/` | Maintenance, refacto, doc |

---

## Convention de commits

Format : `type: description courte`

```
feat: ajouter le mode multi-fenêtres
fix: corriger le tri avec les onglets épinglés
chore: mettre à jour le README
```

Types acceptés : `feat`, `fix`, `chore`, `docs`, `refactor`, `test`

---

## Tester l'extension localement

1. Ouvrir `brave://extensions` (ou `chrome://extensions`)
2. Activer le **mode développeur**
3. **Charger l'extension non empaquetée** → sélectionner le dossier `extension/`
4. Après modification d'un fichier : cliquer **Actualiser** sur la carte de l'extension

Aucun build nécessaire — vanilla JS.

---

## Structure du projet

```
extension/
├── manifest.json       # MV3 — permissions minimales
├── background.js       # Service worker : icône + raccourci clavier
├── settings.js         # loadSettings() / saveSettings()
├── utils.js            # Logique pure (pas de DOM)
├── popup.html/css/js   # Interface popup
└── options.html/css/js # Page de configuration
```

---

## Règles de code

- Vanilla JS uniquement — pas de dépendances npm
- Pas d'`eval()`, pas d'`innerHTML` sans échappement
- La logique pure va dans `utils.js` (pas de DOM)
- Le DOM va dans `popup.js` / `options.js`

---

## Licence

En contribuant, tu acceptes que ton code soit distribué sous la licence [MIT](LICENSE).
