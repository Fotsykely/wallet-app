/** Every string shown on screen lives here. The code itself stays in English. */
export const fr = {
  tabs: {
    home: 'Accueil',
    history: 'Historique',
    budget: 'Budget',
    upcoming: 'À venir',
    settings: 'Réglages',
  },
  actions: {
    addTransaction: 'Ajouter une transaction',
    close: 'Fermer',
  },
  home: {
    emptyTitle: 'Bienvenue dans Wallet',
    emptyDescription: 'Ton argent disponible, tes enveloppes et tes prochaines dépenses ici.',
  },
  history: {
    emptyTitle: 'Aucune transaction',
    emptyDescription: 'Tes revenus et dépenses apparaîtront ici, jour par jour.',
  },
  budget: {
    emptyTitle: 'Aucune enveloppe',
    emptyDescription: 'Répartis ton argent dans des enveloppes et ne dépense que ce qui est prévu.',
  },
  upcoming: {
    emptyTitle: 'Rien de prévu',
    emptyDescription: 'Planifie un achat : son montant sera réservé dès maintenant.',
  },
  settings: {
    emptyTitle: 'Réglages',
    emptyDescription: 'Devise, mois budgétaire, notifications et sauvegardes.',
  },
  newTransaction: {
    title: 'Nouvelle transaction',
    comingSoonTitle: 'Saisie rapide',
    comingSoonDescription: 'Le clavier et le choix de l’enveloppe arrivent à l’étape 4.',
  },
} as const;
