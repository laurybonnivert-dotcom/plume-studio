# Plume Studio 1.1

Application de bureau en français pour traiter localement des PDF, des images et des vidéos. Les modèles de reconnaissance de texte français et anglais sont fournis.

[Télécharger les installateurs](https://github.com/laurybonnivert-dotcom/plume-studio/releases/latest)

![Accueil de Plume Studio](apercu.png)

## Installation

- Sur Mac Apple Silicon, ouvrez le fichier .pkg. L’application est placée dans Applications.
- Sous Windows x64, lancez le fichier .exe. L’installation concerne l’utilisateur courant.

Cette version ne possède pas de certificat de distribution. Le système peut bloquer son ouverture. Les empreintes SHA-256 sont jointes à la version.

## Utilisation

Sélectionnez un onglet puis un outil. Déposez vos fichiers et ajustez les paramètres. Pour les PDF, cliquez sur **Aperçu du résultat** puis sur **Enregistrer**. Cliquez sur une page pour l’agrandir. Les vignettes de l’outil Organiser permettent de déplacer, dupliquer et retirer des pages.

Pour les retouches d’image, l’aperçu se met à jour après une courte pause. Dans un lot, choisissez un fichier pour l’examiner. Après traitement, parcourez les résultats dans le menu de l’archive ZIP.

Pour les vidéos, cliquez sur **Aperçu · 6 s** pour vérifier un extrait, puis sur **Exporter** pour choisir la destination. L’assemblage montre au maximum deux secondes de chacun des trois premiers clips.

![Comparaison d’un extrait avant et après passage en noir et blanc](comparaison.png)

[Voir les changements par version](CHANGELOG.md)

- **PDF** — 30 outils dont fusion, tri, extraction, rotation, annotations, champs, signets, conversion, compression et OCR.
- **Images** — 13 outils dont conversion par lot, recadrage centré, filtres, filigrane, assemblage, PDF et OCR.
- **Vidéos** — 14 outils dont découpe, assemblage, vitesse, compression, GIF et extraction audio.

## Limites

L’édition PDF ajoute des éléments et conserve le texte d’origine. La conversion Word peut modifier les polices, les tableaux complexes et la pagination. Les scans nécessitent l’OCR. L’aperçu des fichiers Word affiche le texte. Les pièces jointes de type inconnu et certains codecs ne sont pas prévisualisables.

La compression PDF sans perte réorganise le fichier et conserve l’original si le résultat est plus volumineux. Les autres modes transforment les pages en images. Les champs sont de type texte. Les signets sont remplacés par une liste simple. Vérifiez le contenu après OCR et détection de pages blanches. Le scanner passe par l’utilitaire du système puis l’import d’une image. L’inversion vidéo est réservée aux clips courts.

## Compilation

Sur macOS Apple Silicon avec les outils de développement Apple, Python 3, Node 24, npm et makensis, lancez dans un clone neuf :

    npm ci
    npm run build

Le script télécharge Electron et FFmpeg, vérifie leurs empreintes, regroupe les ressources locales, teste les traitements et génère les deux installateurs dans dist. Les tests emploient des fichiers synthétiques. Le test vidéo simule la fenêtre d’enregistrement. L’accès à une caméra, à un scanner physique ou à la capture d’écran dépend du matériel et des autorisations système.

## Développement

Créez une branche courte à partir de main avec un préfixe feat/, fix/ ou ci/. Regroupez les changements par fonction dans des commits distincts. Ouvrez une demande de fusion après les tests. Préparez la distribution sur release/X.Y.Z, mettez à jour le journal des changements et associez le tag annoté vX.Y.Z au commit fusionné. Le workflow Windows vérifie l’installateur publié en préversion avant sa promotion.

Les mentions des dépendances sont dans app/NOTICE.txt. FFmpeg est exécuté comme programme séparé.
