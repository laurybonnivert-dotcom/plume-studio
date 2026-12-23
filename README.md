# Plume Studio

Application de bureau en français pour traiter localement des PDF, des images et des vidéos. Les modèles de reconnaissance de texte français et anglais sont fournis.

[Télécharger les installateurs](https://github.com/laurybonnivert-dotcom/plume-studio/releases/latest)

![Accueil de Plume Studio](apercu.png)

## Installation

- Sur Mac Apple Silicon, ouvrez le fichier .pkg. L’application est placée dans Applications.
- Sous Windows x64, lancez le fichier .exe. L’installation concerne l’utilisateur courant.

Cette première version ne possède pas de certificat de distribution. Le système peut bloquer son ouverture. Les empreintes SHA-256 sont jointes à la version.

## Utilisation

Sélectionnez un onglet puis un outil. Déposez vos fichiers et ajustez les paramètres. Cliquez sur Créer le résultat puis sur le lien de téléchargement. Pour les vidéos, choisissez le fichier de destination dans la fenêtre d’enregistrement.

- **PDF** — 30 outils dont fusion, tri, extraction, rotation, annotations, champs, signets, conversion, compression et OCR.
- **Images** — 13 outils dont conversion par lot, recadrage centré, filtres, filigrane, assemblage, PDF et OCR.
- **Vidéos** — 14 outils dont découpe, assemblage, vitesse, compression, GIF et extraction audio.

## Limites de la version 1.0

L’édition PDF ajoute du texte. Elle ne modifie pas les paragraphes existants. L’import DOCX et TXT et l’export DOCX et TXT conservent le texte avec une mise en page simple. La compression PDF transforme les pages en images. La création de champs ajoute un champ texte à la fois. Les signets sont remplacés par une liste simple. Vérifiez le contenu après OCR ou détection de pages blanches. Le scanner passe par l’utilitaire du système puis l’import d’une image. L’assemblage vidéo exige des flux compatibles. L’inversion est réservée aux clips courts.

## Compilation

Sur macOS Apple Silicon avec les outils de développement Apple, Python 3, Node 24, npm et makensis, lancez dans un clone neuf :

    npm ci
    npm run build

Le script télécharge Electron et FFmpeg, vérifie leurs empreintes, regroupe les ressources locales, teste les traitements et génère les deux installateurs dans dist. Les tests emploient des fichiers synthétiques. Le test vidéo simule la fenêtre d’enregistrement. La caméra, le scanner, la capture réelle et l’exécution sur Windows restent à valider.

Les mentions des dépendances sont dans app/NOTICE.txt. FFmpeg est exécuté comme programme séparé.
