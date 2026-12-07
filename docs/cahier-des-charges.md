# Cahier des charges – Wallet App

_7 décembre 2026 · Ando_

> Transcription légèrement condensée du [PDF d'origine](cahier-des-charges.pdf). Les précisions et
> corrections validées sont dans [decisions.md](decisions.md) et **priment** sur ce document.

## 1. Contexte, objectifs et périmètre

Wallet App est une application mobile personnelle qui permet de noter chaque dépense et chaque
revenu, et de ne dépenser que l'argent prévu dans un budget. Elle sera développée par Ando avec
Claude Code ; ce document sert de référence unique pour le développement.

### Objectifs

1. Savoir à tout moment combien j'ai gagné et dépensé, par jour, par semaine et par mois.
2. Répartir mon argent dans des enveloppes (courses, loisirs, épargne…) et ne pouvoir dépenser que
   ce qui reste dans l'enveloppe choisie.
3. Protéger une épargne « intouchable » qu'aucune dépense ne peut entamer.
4. Anticiper les achats prévus (ex. une montre dans 5 jours) pour voir leur impact avant qu'ils
   arrivent.
5. Ne jamais perdre mes données : sauvegarde en ligne optionnelle, import et export de fichiers.
6. Être prévenu quand je dépense trop ou quand de l'argent arrive.

### Périmètre

- **Dans le périmètre** : un seul utilisateur, une seule devise par défaut (MGA ou EUR, à choisir
  au premier lancement), Android en priorité puis iOS, fonctionnement complet hors ligne.
- **Hors périmètre** : connexion automatique aux banques ou au mobile money, partage de budget
  entre plusieurs personnes, conseils financiers, version web.

### Principes

- **Hors ligne d'abord** : toutes les données vivent sur le téléphone ; le cloud n'est qu'une copie
  de sauvegarde et de synchronisation.
- **Saisie en moins de 5 secondes** : ajouter une dépense doit tenir en 3 touches (montant,
  enveloppe, valider).
- **Le budget fait la loi** : l'app refuse ou signale toute dépense qui dépasse le disponible.

## 2. Concepts clés et règles métier

Tout l'argent qui entre passe d'abord par « À répartir », puis est réparti dans des enveloppes ;
une dépense ne peut sortir que d'une enveloppe qui a assez d'argent.

```
Revenu → À répartir ─┬→ Enveloppe Courses ─┬→ Dépense (jamais plus que le solde, R2)
   (manuelle ou      ├→ Enveloppe Loisirs ─┘
    automatique, R5) └→ Épargne verrouillée   (aucune dépense possible, R3)
```

L'épargne verrouillée ne reçoit que des entrées ; les dépenses ne sortent que des enveloppes
ouvertes, dans la limite de leur solde.

### Vocabulaire

| Terme | Définition |
| --- | --- |
| Compte | Un endroit où se trouve l'argent réel : espèces, compte bancaire, mobile money. Chaque transaction est liée à un compte. |
| Transaction | Un mouvement d'argent daté : revenu, dépense ou transfert. |
| À répartir | Argent reçu mais pas encore affecté à une enveloppe. C'est une enveloppe système, non supprimable. |
| Enveloppe | Une part de l'argent réservée à un usage (Courses, Transport, Loisirs…). Elle a un solde disponible. |
| Enveloppe verrouillée | Enveloppe d'épargne « intouchable » : aucune dépense ne peut en sortir. |
| Dépense planifiée | Une dépense prévue à une date future (ex. montre dans 5 jours). Le montant est réservé dès sa création. |
| Catégorie | Étiquette facultative pour l'analyse (ex. Restaurant dans l'enveloppe Loisirs). |

### Règles de calcul

- **Solde total** = somme des soldes de tous les comptes.
- **Solde d'une enveloppe** = montants alloués − dépenses réalisées − dépenses planifiées encore à
  venir.
- **Disponible à dépenser** = somme des soldes des enveloppes non verrouillées.
- **Invariant** : solde total = À répartir + somme des soldes de toutes les enveloppes + montants
  réservés pour les dépenses planifiées. Un écart signale une erreur et doit être visible dans
  l'écran de diagnostic.

### Règles de gestion

- **R1 – Pas de dépense sans enveloppe.** Chaque dépense est imputée à une enveloppe (ou à
  À répartir).
- **R2 – Pas de dépassement.** Si le montant dépasse le solde de l'enveloppe, l'app bloque la
  saisie et propose : prendre la différence dans une autre enveloppe non verrouillée, ou réduire le
  montant. Un réglage « mode souple » permet de passer en simple avertissement.
- **R3 – Épargne intouchable.** Une enveloppe verrouillée n'accepte que des entrées. Pour en sortir
  de l'argent, il faut d'abord la déverrouiller (confirmation explicite + code PIN ou biométrie),
  et l'action est notée dans l'historique.
- **R4 – Objectif d'épargne.** Une enveloppe peut avoir un objectif (montant cible, date
  optionnelle) avec une barre de progression.
- **R5 – Revenus.** Un revenu va dans À répartir, sauf si une règle de répartition automatique est
  définie (ex. 20 % vers Épargne dès réception).
- **R6 – Réserve des dépenses planifiées.** Créer une dépense planifiée réserve son montant dans
  l'enveloppe choisie. Si l'enveloppe n'a pas assez, l'app le signale tout de suite.
- **R7 – Échéance.** À la date prévue, l'app notifie et demande de confirmer (montant réel
  modifiable), reporter ou annuler. Confirmer transforme la réservation en dépense réelle ; annuler
  rend l'argent à l'enveloppe.
- **R8 – Transferts.** Déplacer de l'argent entre comptes ne change aucune enveloppe ; déplacer
  entre enveloppes ne change aucun compte.
- **R9 – Montants.** Tous les montants sont stockés en entiers dans la plus petite unité de la
  devise (centimes pour EUR, ariary pour MGA), jamais en nombres à virgule.

## 3. Fonctionnalités détaillées

L'app compte huit modules ; les identifiants F1 à F8 sont repris dans les user stories et le
découpage MVP.

### F1 – Saisie des transactions

- Bouton « + » toujours visible, qui ouvre un clavier numérique directement.
- Champs : type (dépense, revenu, transfert), montant, enveloppe, compte, date et heure (par défaut
  maintenant), catégorie, note, photo de ticket (V2).
- Dernière enveloppe et dernier compte utilisés pré-remplis.
- Modèles rapides : transactions fréquentes en un toucher (ex. « Taxi 5 000 »).
- Transactions récurrentes : salaire, loyer, abonnements, avec fréquence (quotidienne,
  hebdomadaire, mensuelle) ; elles génèrent une dépense planifiée à chaque échéance.
- Modification et suppression avec annulation possible pendant 5 secondes.

### F2 – Vues jour, semaine, mois

- Onglet Historique avec un sélecteur Jour / Semaine / Mois / Personnalisé et des flèches pour
  naviguer entre périodes.
- Pour chaque période : total des revenus, total des dépenses, solde net, liste des transactions
  groupées par jour.
- Filtres : enveloppe, compte, catégorie, type, recherche dans les notes.
- Statistiques : répartition des dépenses par enveloppe (anneau), évolution des dépenses sur 6 mois
  (barres), comparaison avec la période précédente.
- Réglage du premier jour de la semaine (lundi par défaut) et du jour de début du mois budgétaire
  (ex. le 25 si le salaire tombe le 25).

### F3 – Enveloppes budgétaires

- Créer, renommer, archiver une enveloppe ; icône et couleur.
- Paramètres : montant mensuel prévu, verrouillée oui/non, objectif d'épargne (montant, date),
  report du reste au mois suivant oui/non.
- Écran Budget : liste des enveloppes avec barre de progression (dépensé / alloué), disponible en
  gros, À répartir en haut.
- Répartir : glisser de l'argent de À répartir vers les enveloppes, ou bouton « Remplir selon les
  montants prévus ».
- Déplacer de l'argent entre enveloppes (règle R3 pour les verrouillées).
- Début de mois : proposer de reporter les restes ou de les renvoyer vers À répartir.

### F4 – Dépenses planifiées

- Créer une dépense future : montant, enveloppe, date prévue, note (ex. « Montre – dans 5 jours »).
- Liste « À venir » triée par date, avec compte à rebours et total réservé.
- Vue « Solde prévisionnel » : solde disponible jour par jour sur les 30 prochains jours, en tenant
  compte des dépenses planifiées et des revenus récurrents.
- Rappel la veille et le jour J, puis confirmation, report ou annulation (règle R7).

### F5 – Comptes

- Plusieurs comptes (Espèces, Banque, Mobile money…) avec solde initial.
- Transferts entre comptes.
- Ajustement de solde : si le solde réel diffère, créer une transaction d'ajustement explicite.

### F6 – Sauvegarde et synchronisation cloud (optionnelle)

- L'app marche sans compte. La sync s'active dans Réglages en créant un compte (e-mail + mot de
  passe ou Google).
- Sync automatique quand le réseau est disponible, plus un bouton « Synchroniser maintenant » ;
  date de dernière sync affichée.
- Changement de téléphone : installer l'app, se connecter, toutes les données redescendent.
- Conflits : la dernière modification gagne, enregistrement par enregistrement ; les suppressions
  sont des marquages (pas d'effacement physique) pour se propager correctement.
- Déconnexion et suppression du compte cloud possibles, avec choix de garder ou non les données
  locales.

### F7 – Import et export

- **Export JSON complet** : toutes les tables, avec version du format ; permet une restauration
  intégrale.
- **Export CSV des transactions** : une ligne par transaction, pour Excel ou Google Sheets ; filtre
  par période.
- **Import JSON** : restauration d'une sauvegarde, au choix « remplacer tout » ou « fusionner »
  (dédoublonnage par identifiant).
- **Import CSV** : assistant qui associe les colonnes du fichier aux champs (date, montant, type,
  enveloppe, note), aperçu avant validation, création des enveloppes manquantes.
- Partage du fichier via le menu système (Drive, e-mail, WhatsApp…).
- Sauvegarde locale automatique hebdomadaire (V2).

### F8 – Notifications

| Notification | Déclencheur | Réglable |
| --- | --- | --- |
| Enveloppe presque vide | Dépensé ≥ 80 % de l'enveloppe (seuil réglable) | Seuil, oui/non par enveloppe |
| Enveloppe vide ou dépassée | Solde de l'enveloppe ≤ 0 | Oui/non |
| Dépense refusée | Saisie bloquée par la règle R2 | Toujours (message dans l'app) |
| Argent à répartir | Un revenu arrive dans À répartir | Oui/non |
| Dépense planifiée | Veille et jour J d'une dépense planifiée | Heure du rappel |
| Solde prévisionnel négatif | Le solde prévu passe sous 0 dans les 30 jours | Oui/non |
| Objectif atteint | Une enveloppe d'épargne atteint son objectif | Oui/non |
| Rappel de saisie | Aucune saisie dans la journée, à 20 h | Heure, oui/non |
| Bilan | Résumé hebdomadaire (dimanche) et mensuel | Oui/non |

Toutes les notifications sont locales (calculées sur le téléphone), donc elles marchent sans réseau
et sans compte.

## 4. User stories et critères d'acceptation

| ID | Module | En tant qu'utilisateur, je veux… | Critères d'acceptation | Priorité |
| --- | --- | --- | --- | --- |
| US01 | F1 | noter une dépense en moins de 5 secondes | Depuis l'accueil, 3 touches suffisent : « + », montant, valider (enveloppe pré-remplie). La transaction apparaît aussitôt dans l'historique et les soldes sont mis à jour. | MVP |
| US02 | F1 | noter un revenu | Le revenu s'ajoute au compte choisi et à « À répartir ». Une notification « Argent à répartir » est proposée. | MVP |
| US03 | F1 | modifier ou supprimer une transaction | Les soldes sont recalculés. Une suppression peut être annulée pendant 5 secondes. | MVP |
| US04 | F2 | voir mes dépenses et revenus du jour, de la semaine, du mois | Le sélecteur change la période ; totaux revenus, dépenses, net corrects ; navigation vers la période précédente/suivante. | MVP |
| US05 | F2 | filtrer l'historique par enveloppe, compte ou catégorie | Les totaux affichés correspondent au filtre. | MVP |
| US06 | F2 | voir des graphiques de mes dépenses | Anneau par enveloppe et barres sur 6 mois ; un toucher sur une part affiche le détail. | V2 |
| US07 | F3 | créer des enveloppes avec un montant mensuel | L'enveloppe apparaît dans l'écran Budget avec sa barre de progression. | MVP |
| US08 | F3 | répartir l'argent de « À répartir » dans mes enveloppes | Impossible de répartir plus que « À répartir » ; l'invariant de la section 2 reste vrai. | MVP |
| US09 | F3 | être empêché de dépenser plus que le solde de l'enveloppe | Une dépense supérieure au solde est bloquée ; l'app propose de prendre la différence dans une autre enveloppe ou de réduire le montant. | MVP |
| US10 | F3 | avoir une épargne que je ne peux pas toucher | Une enveloppe verrouillée n'apparaît pas dans le choix d'enveloppe d'une dépense ; la déverrouiller demande PIN ou biométrie et laisse une trace. | MVP |
| US11 | F3 | suivre un objectif d'épargne | Barre de progression vers le montant cible ; notification à 100 %. | V2 |
| US12 | F4 | prévoir un achat dans X jours | La dépense planifiée réserve le montant dans l'enveloppe, apparaît dans « À venir » avec un compte à rebours. | MVP |
| US13 | F4 | confirmer, reporter ou annuler une dépense prévue le jour J | Notification le jour J ; confirmer crée la dépense réelle (montant modifiable) ; annuler libère la réserve. | MVP |
| US14 | F4 | voir mon solde prévisionnel sur 30 jours | Courbe jour par jour incluant planifiées et récurrentes ; alerte si elle passe sous 0. | V2 |
| US15 | F1 | enregistrer mes revenus et dépenses récurrents | Chaque échéance crée une dépense ou un revenu planifié à confirmer. | V2 |
| US16 | F7 | exporter toutes mes données | Un fichier JSON complet et un CSV des transactions sont générés et partageables. | MVP |
| US17 | F7 | importer une sauvegarde ou un CSV | JSON : remplacer ou fusionner sans doublon. CSV : association des colonnes et aperçu avant import. | MVP (JSON), V2 (CSV) |
| US18 | F6 | retrouver mes données sur un nouveau téléphone | Après connexion sur le nouveau téléphone, toutes les données sont présentes ; aucun doublon. | V2 |
| US19 | F6 | utiliser l'app sans réseau ni compte | Toutes les fonctions sauf la sync marchent en mode avion. | MVP |
| US20 | F8 | être alerté quand une enveloppe est presque vide | Notification au passage du seuil (80 % par défaut), une seule fois par enveloppe et par période. | MVP |
| US21 | F8 | recevoir un bilan hebdomadaire et mensuel | Notification le dimanche soir et le 1er du mois budgétaire avec totaux et plus grosse enveloppe. | V2 |
| US22 | — | protéger l'app par code ou empreinte | Verrouillage à l'ouverture et après 5 min en arrière-plan (réglable). | V2 |

## 5. Modèle de données

La base locale compte neuf tables ; les mêmes tables existent côté cloud quand la sync est activée.

**Convention de nommage** : dans le code, tout est en anglais : noms de tables, colonnes,
variables, fonctions, fichiers, clés JSON et en-têtes CSV. Tables et colonnes en `snake_case`,
tables au pluriel (`planned_expenses`), variables et fonctions en `camelCase`, types et composants
en `PascalCase`. Seuls les textes affichés à l'écran sont en français, regroupés dans un fichier de
traductions (`src/i18n/fr.ts`).

**Champs communs à toutes les tables** (nécessaires à la synchronisation) : `id` (UUID v4 généré
sur le téléphone), `created_at`, `updated_at` (horodatage UTC), `deleted_at` (vide sauf
suppression logique). Côté cloud, chaque ligne porte aussi `user_id`.

| Table | Champs principaux | Remarques |
| --- | --- | --- |
| `accounts` | `name`, `type` (cash, bank, mobile_money, other), `initial_balance`, `currency`, `icon`, `color`, `archived` | Le solde courant est calculé, jamais stocké. |
| `envelopes` | `name`, `icon`, `color`, `monthly_target`, `is_locked`, `goal_amount`, `goal_date`, `rollover` (oui/non), `is_system`, `sort_order`, `archived` | Une enveloppe système « À répartir » est créée au premier lancement (`is_system` = vrai). |
| `categories` | `name`, `icon`, `parent_id` | Facultatives, pour l'analyse. |
| `transactions` | `type` (expense, income, transfer, adjustment), `amount` (entier, positif), `account_id`, `to_account_id` (transferts), `envelope_id`, `category_id`, `occurred_at`, `note`, `planned_id` (si issue d'une planifiée), `recurring_id` | Le sens du mouvement est donné par `type`, pas par le signe. |
| `allocations` | `from_envelope_id`, `to_envelope_id`, `amount`, `occurred_at`, `note` | Toute entrée ou sortie d'argent d'une enveloppe hors dépense passe par ici, y compris « À répartir » vers une enveloppe. |
| `planned_expenses` | `amount`, `envelope_id`, `account_id`, `due_date`, `note`, `status` (pending, done, cancelled), `recurring_id` | Tant que `status` = pending, le montant est réservé dans l'enveloppe. |
| `recurring_rules` | `type` (expense, income), `amount`, `envelope_id`, `account_id`, `frequency` (daily, weekly, monthly, yearly), `interval`, `start_date`, `end_date`, `next_date`, `note` | Génère une ligne `planned_expenses` (ou un revenu à confirmer) à chaque échéance. |
| `settings` | `key`, `value` | Devise, premier jour de semaine, jour de début de mois, seuils de notification, mode souple, verrouillage. |
| `audit_log` | `action` (unlock_envelope, import, restore…), `entity_id`, `details`, `occurred_at` | Trace des déverrouillages d'épargne et des imports. |

### Formats d'échange

- **JSON** : un objet `{ "format": "wallet-app", "version": 1, "exported_at": …, "currency": …,
  "accounts": […], "envelopes": […], … }` avec toutes les tables, lignes supprimées exclues.
- **CSV des transactions** : colonnes `date` (AAAA-MM-JJ HH:MM), `type`, `amount` (nombre décimal
  avec point), `account`, `envelope`, `category`, `note`, `id` ; séparateur virgule, encodage UTF-8
  avec BOM pour Excel.

### Calculs dérivés

Les soldes de comptes et d'enveloppes sont recalculés à partir des transactions, répartitions et
dépenses planifiées en attente ; ils peuvent être mis en cache pour l'affichage, mais la source de
vérité reste l'historique.

## 6. Architecture et stack recommandée

React Native avec Expo, une base SQLite locale comme source de vérité, et Supabase comme sauvegarde
cloud optionnelle.

| Couche | Choix recommandé | Pourquoi |
| --- | --- | --- |
| Framework mobile | React Native + Expo (SDK 58), TypeScript strict | Un seul code Android/iOS, build cloud EAS sans Mac, écosystème très documenté. |
| Navigation | Expo Router (onglets : Accueil, Historique, Budget, À venir, Réglages) | Inclus dans Expo, navigation par fichiers. |
| Base locale | SQLite via `expo-sqlite` + Drizzle ORM (schéma typé et migrations) | Hors ligne, requêtes SQL pour les totaux par période, migrations versionnées. |
| État de l'interface | Zustand pour l'état global léger ; requêtes « live » Drizzle pour les données | Pas de duplication des données hors de la base. |
| UI | Composants maison + une librairie simple (ex. Tamagui ou React Native Paper), thème clair/sombre | Rapidité de développement. |
| Graphiques (V2) | Victory Native ou react-native-gifted-charts | Anneau, barres, courbe de solde prévisionnel. |
| Notifications | `expo-notifications` (notifications locales programmées) | Pas besoin de serveur pour les alertes. |
| Sécurité | `expo-local-authentication` (biométrie), `expo-secure-store` (PIN, jetons) | Déverrouillage de l'épargne et de l'app. |
| Fichiers | `expo-file-system`, `expo-sharing`, `expo-document-picker`, Papa Parse pour le CSV | Import et export. |
| Cloud (optionnel) | Supabase : Auth (e-mail, Google), Postgres avec Row Level Security par `user_id` | Offre gratuite suffisante, Postgres standard, exportable. |
| Sync | Sync maison « push/pull » par `updated_at` ; alternative : PowerSync | Un seul utilisateur, donc une sync simple suffit. |
| Tests | Jest + React Native Testing Library ; Maestro pour les parcours (V2) | Les règles de calcul (section 2) doivent être couvertes par des tests unitaires. |
| Livraison | EAS Build et EAS Update | APK/AAB Android et build iOS sans machine Mac. |

**Alternative** : Flutter + Drift (SQLite) + Supabase, si Ando préfère Dart.

### Principe de synchronisation

1. Chaque écriture locale met à jour `updated_at` et marque la ligne « à envoyer ».
2. **Push** : l'app envoie à Supabase toutes les lignes modifiées depuis la dernière sync (upsert
   par `id`).
3. **Pull** : l'app récupère les lignes dont `updated_at` côté serveur est plus récent que le
   dernier pull, et les applique si elles sont plus récentes que la version locale (dernière
   écriture gagne).
4. Les suppressions sont des `deleted_at` renseignés, jamais des effacements, pour se propager.
5. Déclenchement : à l'ouverture, au retour du réseau, après chaque modification (avec un délai de
   30 s) et via le bouton manuel.
6. Nouveau téléphone : après connexion, un pull complet remplit la base locale.

### Organisation du code suggérée

- `app/` : écrans (Expo Router).
- `src/db/` : schéma Drizzle, migrations, requêtes.
- `src/domain/` : règles métier pures (soldes, R1 à R9, prévisionnel), sans dépendance à React,
  entièrement testées.
- `src/sync/`, `src/io/` (import/export), `src/notifications/`, `src/ui/`.

## 7. Exigences non fonctionnelles

| Domaine | Exigence | Mesure de validation |
| --- | --- | --- |
| Hors ligne | 100 % des fonctions sauf la sync marchent en mode avion | Test manuel en mode avion sur chaque écran |
| Performance | Ouverture de l'app en moins de 2 s ; ajout d'une transaction affiché en moins de 200 ms | Android d'entrée de gamme avec 10 000 transactions |
| Volume | Fluide jusqu'à 50 000 transactions (environ 10 ans d'usage intensif) | Jeu de données généré pour les tests |
| Exactitude | Montants en entiers, jamais en nombres à virgule ; invariant de la section 2 toujours vrai | Tests unitaires du module domain (couverture ≥ 90 %) |
| Fiabilité | Chaque saisie est enregistrée dans une transaction SQLite ; migrations testées avant chaque version | Test de mise à jour depuis la version précédente |
| Sécurité | Verrouillage par PIN ou biométrie ; jetons dans le stockage sécurisé ; HTTPS uniquement ; Row Level Security Supabase | Revue de sécurité avant activation de la sync |
| Confidentialité | Aucune donnée envoyée sans activation volontaire de la sync ; aucun traceur publicitaire ; suppression du compte cloud depuis l'app | Vérification des requêtes réseau |
| Portabilité | Export JSON complet réimportable à l'identique | Test aller-retour export puis import |
| Compatibilité | Android 10 et plus en priorité ; iOS 16 et plus ensuite ; écrans de 5 à 7 pouces | Test sur 2 tailles d'écran |
| Ergonomie | Saisie d'une dépense en 3 touches ; utilisable à une main ; thème sombre ; textes agrandis du système respectés | Test utilisateur par Ando |
| Langue et format | Interface en français ; montants avec séparateur de milliers (ex. 15 000 Ar, 12,50 €) ; dates au format JJ/MM/AAAA | Revue des écrans |
| Coût | Fonctionnement gratuit : offre gratuite Supabase, pas de serveur à payer | Suivi du tableau de bord Supabase |

## 8. Découpage MVP, V2, V3 et plan de développement

### Contenu des versions

- **MVP (usage quotidien, sans compte)** : F1 saisie (hors récurrences et photo), F2 vues
  jour/semaine/mois avec filtres, F3 enveloppes avec règles R1 à R3 et R5 à R9, F4 dépenses
  planifiées avec rappels, F5 comptes et transferts, F7 export JSON + CSV et import JSON, F8
  alertes d'enveloppe et rappels de planifiées. Stories US01–US05, US07–US10, US12, US13, US16,
  US17 (JSON), US19, US20.
- **V2 (sécurité des données et confort)** : F6 sync Supabase et changement de téléphone, import
  CSV, transactions récurrentes, objectifs d'épargne, graphiques, solde prévisionnel 30 jours,
  bilans hebdo/mensuels, verrouillage de l'app, sauvegarde locale automatique. Stories US06, US11,
  US14, US15, US17 (CSV), US18, US21, US22.
- **V3 (pistes)** : photo du ticket, widget d'écran d'accueil pour saisie rapide, multi-devises
  avec taux de change, saisie vocale, règles de répartition automatique avancées, suggestions
  d'enveloppe selon l'historique.

### Plan de développement

Chaque étape se termine par une app qui tourne et des tests verts.

1. **Socle** : projet Expo + TypeScript, Expo Router avec les 5 onglets vides, ESLint/Prettier,
   Jest, `CLAUDE.md`.
2. **Base de données** : schéma Drizzle des tables de la section 5, migrations, données de départ
   (compte Espèces, enveloppe À répartir, enveloppes exemples).
3. **Module métier** : calcul des soldes, règles R1 à R9, invariant ; tests unitaires avant toute
   interface.
4. **Saisie et historique** : écran d'ajout rapide, liste par jour/semaine/mois, filtres,
   modification et suppression.
5. **Budget** : écran des enveloppes, répartition, blocage des dépassements, épargne verrouillée
   avec biométrie.
6. **Dépenses planifiées** : liste « À venir », réserve, confirmation le jour J.
7. **Notifications locales** : alertes de seuil, rappels de planifiées, réglages.
8. **Import/export** : JSON complet, CSV des transactions, partage.
9. **Finition MVP** : premier lancement (devise, comptes), thème sombre, test sur téléphone réel,
   build Android via EAS.
10. **V2** : Supabase (Auth + tables + RLS), sync push/pull, puis les autres fonctions V2 une par
    une.

### Questions ouvertes (tranchées dans decisions.md)

- Devise principale : ariary (MGA), euro, ou les deux dès le départ ?
- Blocage strict des dépassements par défaut, ou simple avertissement ?
- Android seul pour commencer, ou iOS aussi dès le MVP ?
- Les comptes mobile money (MVola, Orange Money, Airtel Money) doivent-ils avoir un traitement
  particulier, par exemple les frais de retrait ?
