# Wallet App

App mobile personnelle de budget par enveloppes. Hors ligne d'abord, un seul utilisateur.

- Spécification : `docs/cahier-des-charges.md`
- Décisions (priment sur la spécification) : `docs/decisions.md`
- Design : `docs/design-system.md`

## Règles non négociables

- **Code entièrement en anglais** (noms, fichiers, clés JSON, en-têtes CSV). Seuls les textes
  affichés sont en français, dans `src/i18n/fr.ts`.
- **Montants en entiers** dans la plus petite unité de la devise. Jamais de nombre à virgule.
- Tables et colonnes en `snake_case` (pluriel), variables en `camelCase`, types et composants en
  `PascalCase`.
- `src/domain/` est pur : ni React, ni Expo, ni base de données (vérifié par ESLint). Couverture de
  tests ≥ 90 %.
- Chaque écriture se fait dans une transaction SQLite. Les suppressions sont logiques
  (`deleted_at`).
- Aucune donnée ne sort du téléphone sans activation volontaire de la sync.
- Pas de couleur en dur dans les composants : tokens de `src/ui/theme/`.

## Organisation

- `app/` : écrans Expo Router (pas de `src/app/`).
- `src/` : tout le reste, importé avec l'alias `@/`.
  - `domain/` : règles pures (montants, périodes, soldes, R1 à R9).
  - `services/` : les actions. **Toute écriture passe par là** ; un refus lève `RuleError`.
  - `db/` : schéma, migrations, lectures.
  - `security/` : code de l'épargne et empreinte (R3).
  - `notifications/` : rappels et alertes locales. `io/` : fichiers (sauvegarde, CSV).
  - `ui/` : composants et thème. `i18n/` : textes. `test/` : outils de test.
  - `stores/` : état d'interface seulement (Zustand) ; les données viennent de la base.

## Commandes

```bash
npm start                 # serveur de développement (QR code pour Expo Go)
npm run check             # typecheck + lint + tests
npm test -- --coverage
npm run format
npm run db:generate       # après toute modification de src/db/schema.ts
npm run build:apk         # APK Android via EAS (compte expo.dev, voir README)
npx expo install <pkg>    # toujours, à la place de npm install
```

Ne jamais modifier une migration déjà livrée : en générer une nouvelle.

## Façon de travailler

Étape par étape (section 8 du cahier des charges) : à la fin de chaque étape, s'arrêter et attendre
la validation d'Ando. Après validation : commit directement sur `main`, puis push.

@AGENTS.md
