# Wallet App

Budget personnel par enveloppes, hors ligne d'abord (Expo + React Native).

## Installer l'app sur un téléphone Android (sans Expo Go)

L'APK est compilé sur les serveurs d'Expo (EAS) : le code leur est envoyé pour cela. Il faut un
compte gratuit sur [expo.dev](https://expo.dev) ; le nombre de builds gratuits par mois est limité.

```bash
npx eas-cli@latest login   # une seule fois
npm run build:apk
```

1. Au premier build, accepter la création du projet EAS et de la clé de signature.
2. Attendre la fin (la file d'attente gratuite peut être longue).
3. Ouvrir sur le téléphone le lien affiché, télécharger l'APK, puis autoriser l'installation depuis
   le navigateur.

- **Reprendre les données d'Expo Go** : dans Expo Go, Réglages → Sauvegarder ; puis au premier
  lancement de l'APK, « J'ai une sauvegarde ».
- **Mettre à jour** : refaire un build et installer par-dessus, les données restent.
- **Désinstaller efface tout** : garder une sauvegarde ailleurs que sur le téléphone.

## Développer (avec Expo Go)

1. Installer **Expo Go** (Play Store).
2. `npm install` puis `npm start`.
3. Scanner le QR code avec Expo Go (téléphone et ordinateur sur le même Wi-Fi).

Documentation : [cahier des charges](docs/cahier-des-charges.md), [décisions](docs/decisions.md),
[design system](docs/design-system.md).
