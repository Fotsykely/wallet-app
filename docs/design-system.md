# Design system

Les valeurs de référence sont dans [`src/ui/theme/tokens.ts`](../src/ui/theme/tokens.ts). Un
composant n'écrit jamais une couleur en dur : il lit un token via `useTheme()`.

## Direction

Minimalisme avec cartes douces : fond ardoise profond, un seul accent émeraude pour l'argent, gros
chiffre en haut, barres de progression fines. Pas de flou ni de « glassmorphism » (coûteux sur un
Android d'entrée de gamme).

## Couleurs

| Token | Rôle |
| --- | --- |
| `background`, `surface`, `surfaceRaised` | Fond, cartes et barres, éléments au-dessus d'une carte |
| `text`, `textMuted` | Texte principal et secondaire |
| `primary`, `onPrimary`, `primarySoft` | Action principale, contenu posé dessus, fond teinté |
| `income`, `expense` | Entrées et sorties d'argent |
| `warning` | Enveloppe presque vide |
| `locked` | Épargne verrouillée |

La couleur n'est jamais le seul indicateur : toujours un signe, une icône ou un libellé en plus.
Les contrastes (4,5:1 minimum, clair et sombre) sont vérifiés par
`src/ui/theme/__tests__/contrast.test.ts`.

## Typographie

Plus Jakarta Sans. Échelle : `caption` 13, `body` 15, `subtitle` 17, `title` 22, `headline` 28,
`display` 40. Les montants utilisent `fontVariant: ['tabular-nums']` (la police le gère). Le texte
agrandi du système est respecté.

## Icônes

Lucide (`lucide-react-native`), trait de 2 px, tailles 16 / 20 / 24. Jamais d'emoji.

## Interaction

- Cibles tactiles de 48 dp minimum, espacements sur une grille de 4/8.
- Retour visuel immédiat à chaque toucher, sans déplacer la mise en page.
- Animations de 150 à 250 ms, désactivées si « réduire les animations » est actif.
- Chaque contrôle sans texte a un `accessibilityLabel`.
- Zones sûres (encoche, barre de gestes) toujours respectées.

## Accueil (cible de l'étape 4)

Sélecteur de mois, « Disponible à dépenser » en grand, revenus et dépenses du mois, bandeau
« À répartir », enveloppes avec barre et reste, prochaine dépense planifiée, bouton « + ».
