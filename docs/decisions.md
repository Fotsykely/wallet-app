# Décisions et précisions

Validées le 7 décembre 2026. Elles priment sur [cahier-des-charges.md](cahier-des-charges.md).

## Questions ouvertes

| Sujet | Décision |
| --- | --- |
| Devise | Une seule, choisie au 1er lancement (MGA proposée par défaut, EUR possible). Multi-devises en V3. |
| Dépassement (R2) | Blocage strict par défaut ; « mode souple » dans Réglages. |
| Style | Sombre sobre, accent émeraude ; thème clair disponible, l'app suit le téléphone. |
| Android / iOS | Même code ; testé d'abord sur Android, iOS via EAS ensuite. |
| Frais mobile money | MVP : dépense normale + catégorie « Frais ». V2 : champ « frais » sur les transferts. |

## Précisions au modèle et aux règles

1. **Soldes initiaux** : le solde initial d'un compte est une entrée dans « À répartir » (calculée,
   sans ligne de transaction). Sans cela l'invariant est faux dès le premier jour.
2. **Ajustements** : le montant reste positif, donc le type `adjustment` devient `adjustment_in` /
   `adjustment_out`. Ils sont imputés à « À répartir » et jamais bloqués par R2.
3. **Disponible à dépenser** : exclut « À répartir », affiché à part avec un bouton « Répartir ».
   Dépenser depuis « À répartir » reste possible (R1), proposé en dernier.
4. **Seuil de 80 %** : dépensé sur la période ÷ (solde au début de la période + répartitions reçues
   pendant la période).
5. **Dates** : `occurred_at` en millisecondes UTC, regroupement par jour en heure locale.
   `due_date` est une date locale `YYYY-MM-DD`.
6. **Modèles rapides** (MVP) : les 4 combinaisons enveloppe + montant + note les plus fréquentes
   sur 90 jours. Épinglage manuel en V2.
7. **Répartition** : toucher une enveloppe ouvre un clavier montant (pas de glisser-déposer), plus
   le bouton « Remplir selon les montants prévus ».
8. **Épargne verrouillée** : déverrouillage ponctuel, re-verrouillage après l'opération. Sans
   biométrie, un PIN est créé à la première enveloppe verrouillée (haché et salé dans SecureStore).
9. **Saisie** : clavier maison avec touche « 000 » ; reste de l'enveloppe affiché en direct ;
   retour haptique.
10. **Bouton « + »** : flottant au-dessus de la barre d'onglets, visible sur tous les onglets.
11. **Revenus récurrents (V2)** : ajouter un `type` à `planned_expenses` par migration, à ce
    moment-là.

## Base de données (étape 2)

12. **Revenus et ajustements** portent l'`envelope_id` de « À répartir ». Le solde de toute
    enveloppe se calcule ainsi avec la même formule. Seul un transfert n'a pas d'enveloppe.
13. **Règles inscrites dans la base** (contraintes `CHECK`) : pas de dépense sans enveloppe (R1),
    un transfert ne touche aucune enveloppe (R8), montants entiers et positifs (R9).
14. **Données de départ** : identifiants fixes et `updated_at` à 0. Une sauvegarde restaurée ne
    crée pas de doublon et ses versions modifiées l'emportent. Elles ne sont créées qu'une fois.
15. **Colonne ajoutée** : `envelopes.notify_threshold`, pour l'alerte activable par enveloppe (F8).
16. **Dépense planifiée** : le compte est facultatif jusqu'à la confirmation.
17. **Icônes et couleurs** : la base stocke un nom d'icône Lucide et une clé de couleur
    (`amber`, `sky`…), jamais un code hexadécimal, pour que le thème clair/sombre s'applique.

## Règles métier (étape 3)

18. **Prendre la différence ailleurs (R2)** crée une répartition liée à la dépense
    (`allocations.transaction_id`). Supprimer, annuler la suppression ou modifier la dépense traite
    les deux ensemble. Même lien pour les parts automatiques d'un revenu (R5).
19. **Mode souple** : il ne concerne que les dépenses. On ne peut jamais déplacer entre enveloppes
    plus que le solde (US08).
20. **Dépense prévue sans assez d'argent (R6)** : elle est créée et le manque est signalé, sans
    blocage. L'enveloppe peut alors être négative.
21. **Modifier une transaction** : les règles ne sont revérifiées que si le montant ou l'enveloppe
    change. Corriger une note ne doit jamais échouer.
22. **Répartition automatique (R5)** : règles en pourcentage dans le réglage
    `income_allocation_rules`, arrondies à l'unité inférieure ; le reste va dans « À répartir ».
    Elles se définissent depuis l'onglet Budget.
23. **Remplir selon les montants prévus** : complète chaque enveloppe jusqu'à son montant mensuel,
    dans l'ordre de la liste, tant qu'il reste de l'argent. Le faire deux fois n'ajoute rien.
24. **Supprimer une dépense issue d'une planifiée** ne recrée pas la réservation.

## Écrans de saisie et d'historique (étape 4)

25. **Accueil** : les soldes sont toujours ceux d'aujourd'hui. Le sélecteur de mois ne change que la
    carte « Revenus / Dépenses », d'où sa place à l'intérieur de la carte.
26. **Barre d'une enveloppe** : dépensé ce mois ÷ (dépensé + reste). L'argent réservé par une
    dépense prévue n'est pas compté comme disponible.
27. **Totaux de l'historique** : revenus et dépenses seulement. Transferts et ajustements sont
    listés mais ne comptent pas.
28. **Modèles rapides** : proposés à partir de deux saisies identiques ; un toucher enregistre
    directement, avec « Annuler » pendant 5 secondes.
29. **Répartir** (avancé de l'étape 5, sans lui aucune dépense n'est testable) : depuis le bandeau
    « À répartir » ou en touchant une enveloppe. « Annuler » n'est pas proposé pour une enveloppe
    verrouillée (R3).

## Budget et comptes (étape 5)

30. **Code de l'épargne** : 4 chiffres, demandé seulement sans empreinte ni visage. Seule une
    empreinte salée (SHA-256) est gardée dans le stockage chiffré du téléphone, jamais dans la base
    ni dans un export. Cinq erreurs bloquent une minute. C'est un frein contre la tentation et un
    téléphone prêté, pas un coffre-fort : un code à 4 chiffres reste devinable avec le temps.
31. **Code oublié** : le verrouillage d'écran du téléphone permet d'en choisir un nouveau. Sans
    verrouillage d'écran, il faut d'abord en ajouter un.
32. **Archiver une enveloppe** : son reste retourne dans « À répartir » (son découvert en est
    payé). Impossible tant qu'une dépense prévue l'utilise, tout comme la verrouiller. Si une
    vieille dépense est ensuite modifiée ou supprimée, l'argent rendu va dans « À répartir ».
33. **Archiver un compte** : seulement s'il est vide, et jamais le dernier. S'il retrouve un solde
    (vieille transaction supprimée), il réapparaît avec la mention « Archivé » et se réactive.
34. **Solde initial** : saisi à la création du compte seulement. Ensuite, on corrige par
    « Ajuster le solde », qui laisse une trace dans l'historique.
35. **Début de mois** : pour les enveloppes sans report, l'app propose (sans jamais le faire seule)
    de renvoyer vers « À répartir » ce qui restait au début du mois et n'a pas été dépensé depuis.
    L'argent ajouté depuis reste. La question n'est posée qu'une fois par mois budgétaire.
36. **Remplir** : un aperçu enveloppe par enveloppe est montré avant de confirmer.
37. **Noms** : uniques parmi les enveloppes, comptes et catégories actifs, sans tenir compte des
    majuscules.
38. **Catégories** : créées et supprimées dans les Réglages. Une catégorie supprimée n'est plus
    proposée, mais les anciennes transactions gardent son nom.

## Dépenses prévues (étape 6)

39. **Date** : une dépense prévue se crée ou se reporte à aujourd'hui ou plus tard, jamais dans le
    passé.
40. **Échéance** : rien n'est confirmé automatiquement. Le jour venu, et tant qu'elle n'est pas
    traitée, elle apparaît sur l'Accueil dans « À confirmer ». Montant et compte restent
    modifiables ; une annulation peut être défaite.

## Notifications (étape 7)

41. **Désactivées au départ** : proposées une seule fois, après la première dépense prévue, puis
    réglables dans les Réglages. Rien n'est demandé au lancement.
42. **Alertes d'enveloppe** : « presque vide » (seuil réglable) et « vide », chacune une fois par
    enveloppe et par mois budgétaire. Jamais pour une enveloppe verrouillée, ni sans dépense.
43. **Rappels** : la veille et le jour même, à l'heure choisie (9 h par défaut). Sans alarme exacte
    (autorisation spéciale sur Android), le téléphone peut les livrer avec un peu de retard.

## Sauvegarde et export (étape 8)

44. **Sauvegarde JSON** : toutes les tables, sans les lignes supprimées (sauf celles qu'une autre
    ligne utilise encore), sans les réglages de notification ni le code de l'épargne.
45. **Restaurer** : « Fusionner » garde la version la plus récente de chaque ligne et refuse une
    autre devise. « Tout remplacer » reprend le fichier, devise comprise, et supprime (logiquement)
    ce qu'il ne contient pas. Un fichier incomplet ou plus récent que l'app ne change rien.
46. **CSV** : les colonnes du cahier des charges, plus `to_account` (sans elle, un transfert ne dit
    pas où va l'argent). Avec la virgule comme séparateur, un Excel réglé en français peut demander
    de passer par « Données → À partir d'un fichier texte/CSV ».

## Finition (étape 9)

47. **Premier lancement** : devise et argent déjà disponible, ou restauration d'une sauvegarde.
    Avec des transactions ou un solde initial, cet écran n'apparaît pas.
48. **Ordre des enveloppes** : il se change depuis la fiche d'une enveloppe ; « Remplir » le suit.
49. **Rien ne sort tout seul** : la sauvegarde automatique d'Android vers Google Drive est
    désactivée, et les autorisations de stockage et d'affichage par-dessus les autres apps sont
    retirées. En contrepartie, désinstaller l'app efface tout : garder une sauvegarde ailleurs.
50. **Performances**, mesurées sur l'ordinateur et pas encore sur un téléphone : avec 10 000
    transactions, l'accueil se calcule en 12 ms et une dépense s'enregistre en 10 ms ; avec 50 000,
    en 46 ms et 44 ms. Si un téléphone modeste ralentit, des index supplémentaires (nouvelle
    migration) accélèrent l'enregistrement, au prix d'un historique un peu plus lent.

## Écarts avec la stack recommandée

- **CSV** : l'export tient en quelques lignes ; Papa Parse viendra avec l'import CSV (V2).

- **UI** : composants maison seuls, sans Tamagui ni React Native Paper. Le design est simple et une
  librairie alourdirait l'app sur un Android d'entrée de gamme.
