# Plume Studio 1.4.6

Application de bureau en français pour traiter localement des PDF, des images et des vidéos. Les modèles de reconnaissance de texte français et anglais sont fournis.

[Télécharger les installateurs](https://github.com/laurybonnivert-dotcom/plume-studio/releases/latest)

![Accueil de Plume Studio](apercu.png)

## Installation

- Sur Mac Apple Silicon, ouvrez le fichier .pkg. L’application est placée dans Applications.
- Sous Windows x64, lancez le fichier .exe. L’installation concerne l’utilisateur courant.

Cette version ne possède pas de certificat de distribution. Le système peut bloquer son ouverture. Les empreintes SHA-256 sont jointes à la version.

## Mises à jour depuis GitHub

Si vous avez la version 1.0 ou 1.1, installez la dernière version une fois. À partir de la 1.2, l’application recherche les mises à jour cinq secondes après son lancement puis toutes les six heures. Les versions en prépublication sont exclues. Le traitement des documents fonctionne hors ligne. La vérification contacte GitHub sans envoyer vos documents.

Le bouton **Mises à jour** permet de désactiver la recherche automatique, de vérifier immédiatement ou de demander un redémarrage. En mode automatique, une version téléchargée et vérifiée s’installe à la fermeture. En mode manuel, le bouton **Vérifier maintenant** télécharge aussi la nouvelle version, mais l’installation attend votre accord. Si le téléchargement est interrompu, relancez une vérification.

Sur Mac, le remplacement du paquet est atomique si les permissions et le volume le permettent. Sinon, l’application propose d’ouvrir l’installateur macOS. Sur Windows, l’installateur attend la fermeture du processus avant de mettre à jour l’installation de l’utilisateur.

## Votre espace de travail

Recherchez dans les 58 outils avec **⌘ K** ou **Ctrl K**, cliquez sur l’étoile pour enregistrer un favori et utilisez le sélecteur en haut à droite pour choisir le thème. **Récents** conserve les huit derniers outils ouverts.

![Écran d’accueil en mode sombre](apercu-sombre.png)

### Brouillons et confidentialité

Chaque outil conserve un brouillon. Les paramètres, les textes saisis, les emplacements des fichiers et leur ordre sont enregistrés localement dans le profil de l’application, en clair, dans le dossier `drafts-v1`. Le brouillon contient aussi les images ajoutées, les signatures dessinées et le texte des blocs corrigés, y compris leur valeur d’origine. Le fichier source reste à son emplacement. Le résultat exporté est à enregistrer séparément.

- Rouvrez l’outil ou sélectionnez **Brouillons** pour reprendre un travail. L’éditeur PDF avancé mémorise aussi la dernière page consultée à partir de la version 1.4.2. Si un original a changé de taille ou de date ou a été déplacé, rouvrez le fichier pour repartir sur une nouvelle sélection.
- La corbeille dans **Brouillons** permet de supprimer un brouillon sans modifier les fichiers d’origine.
- Pour une session sans enregistrement persistant, décochez **Conserver les prochains changements après fermeture** avant de commencer. Les brouillons existants restent sur le disque jusqu’à leur suppression.
- Une capture ou une photo prise directement dans Plume reste en mémoire pendant la session. Enregistrez le PDF avant de quitter.

## Éditeur PDF avancé

![Correction du budget, surlignage et signature dans l’éditeur PDF](editeur.png)

1. Ouvrez **Éditeur PDF avancé** depuis l’accueil ou l’onglet **PDF**, puis déposez un fichier.
2. Choisissez **Corriger**, cliquez dans un cadre bleu et saisissez le remplacement dans **Propriétés**. Seuls les blocs horizontaux détectés sont accessibles. Les polices latines standard peuvent différer de l’original. Si le texte dépasse, réduisez sa taille ou ajoutez un saut de ligne. Pour un scan, utilisez d’abord l’outil OCR afin d’en extraire le texte.
3. Ajoutez du texte, une image, une annotation dessinée ou une signature manuscrite. La signature est un dessin sans certificat numérique. Pour créer un formulaire, donnez un nom unique à chaque champ ou case à cocher. Les copies reçoivent automatiquement un nom distinct.
4. Cliquez sur un ajout pour le déplacer et tirez la poignée en bas à droite pour le redimensionner. Utilisez les flèches du clavier pour le positionner précisément. Avec le focus sur la page, utilisez **⌘/Ctrl Z** pour annuler, **⌘/Ctrl Maj Z** pour rétablir et **⌘/Ctrl D** pour dupliquer.
5. Cliquez sur **Aperçu et export** pour voir la page courante. Vérifiez les pages puis cliquez sur **Enregistrer** pour créer une copie. Les polices standard utilisent une espace ordinaire à la place des espaces fines insécables.

**Masquage.** Pour cacher une information dans la copie exportée, choisissez **Masquer** et couvrez entièrement la zone. La présence d’un masque convertit toutes les pages en images, sans texte sélectionnable, liens, pièces jointes ni champs interactifs. Vérifiez le fichier obtenu avant de le partager. L’original et le brouillon contiennent toujours les données initiales. Une correction de texte, un rectangle ordinaire ou un recadrage ne garantit aucune confidentialité. Le recadrage laisse le contenu hors cadre dans le fichier.

Si la mention **Brouillon en mémoire pour cette session** apparaît, les changements ne seront pas restaurés après fermeture. Cela peut arriver avec des images volumineuses. Enregistrez le PDF avant de quitter.

## Utilisation

Sélectionnez un onglet puis un outil. Déposez vos fichiers et ajustez les paramètres. Pour les PDF, cliquez sur **Aperçu du résultat** puis sur **Enregistrer**. Cliquez sur une page pour l’agrandir. Les vignettes de l’outil Organiser permettent de déplacer, dupliquer et retirer des pages. Utilisez Ctrl Z ou ⌘ Z pour annuler et Ctrl Y ou ⌘ Maj Z pour rétablir les modifications de l’ordre des pages.

**Organiser les pages** attend que la liste des pages soit prête avant de créer le résultat. Vous pouvez lancer l’export pendant le chargement des vignettes. Le résultat conserve les propriétés du PDF, ses pièces jointes et les signets des pages gardées. Les liens internes suivent le nouvel ordre. Un lien vers une page écartée est retiré. Si la destination est dupliquée, le lien pointe vers sa première occurrence. Vérifiez donc aussi les annexes avant de partager un document réorganisé.

**Trier les pages**, **Supprimer des pages** et **Retirer les pages blanches** conservent les propriétés, les pièces jointes et les signets des pages gardées. Vérifiez les annexes avant de transmettre vos documents. **Rotation** applique l’angle une seule fois à chaque page, même si deux plages se chevauchent. Pour **Numéroter**, choisissez un entier de 0 à 99 999.

**Fusionner** et **Dossier de candidature** reprennent les signets des documents et leurs pièces jointes intégrées. Avant d’envoyer un dossier, vérifiez les annexes. Pour retrouver les annexes omises lors d’une fusion réalisée avant la version 1.4.6, recréez le fichier à partir des originaux.

**Superposer** associe les pages dans l’ordre. Utilisez deux PDF de même longueur ou placez en deuxième position une page unique à répéter. L’outil conserve les champs de formulaire standard et les notes du deuxième PDF, même s’ils sont les seuls éléments de la page. Pour positionner du texte, une note ou un champ, saisissez un numéro de page entier. Vous pouvez saisir 20,5 ou 20.5 dans les coordonnées.

**Formulaires PDF.** Les champs de texte et cases à cocher standard restent modifiables après une fusion, une extraction, une réorganisation, un changement de format (A4, A3 ou Lettre) ou une mise en planche (2, 4 ou 9 pages). Les noms identiques de documents différents reçoivent un suffixe pour éviter qu’une modification se propage à un autre champ. Vérifiez les formulaires complexes dans votre lecteur habituel. Les tests ne couvrent pas les formulaires dynamiques XFA ni les scripts de calcul.

**Métadonnées** affiche le titre, l’auteur et le sujet du PDF. Seules les valeurs que vous modifiez sont remplacées. Pour effacer une valeur, videz le champ. Si un bloc XMP est présent, Plume y répercute les modifications. Si Plume ne peut pas lire ce bloc, l’export des modifications est interrompu.

**Documents sensibles.** Si vous avez supprimé des pages liées ou modifié un auteur dans une version antérieure à la 1.4.4, recréez les exports concernés depuis les originaux. La mise à jour ne modifie aucun fichier déjà enregistré. Les propriétés personnalisées, les annotations et les pièces jointes peuvent aussi contenir des informations personnelles.

**Pages par feuille** conserve les notes de l’outil Annoter sur les grilles de 2, 4 et 9 pages. La conservation de toutes les autres annotations créées dans des logiciels tiers n’est pas garantie.

**Retirer les pages blanches** conserve les pages qui présentent du texte, une annotation ou des pixels non blancs à la résolution de détection. Pour les scans avec un fond légèrement gris, utilisez **Organiser les pages** afin de choisir les feuilles à supprimer.

**Pièces jointes** utilise le nom du fichier et son extension, même si le PDF lui donne un autre libellé. Si deux noms deviennent identiques, le ZIP conserve les deux contenus sous des noms distincts, par exemple `note_1.txt` et `note_1 (2).txt`.

**Convertir en PDF** et **Dossier de candidature** utilisent les polices locales pour les noms internationaux, dont Noto Sans JP fournie avec l’application. Le rendu de certaines écritures dépend des polices disponibles. Dans un PDF consultable, le symbole € reste dans la couche de texte si l’OCR l’a reconnu.

Pour les **TXT**, la conversion en PDF garde les espaces, les tabulations et les retours à la ligne. Les lignes trop longues se poursuivent à la ligne suivante. Plume lit les fichiers UTF-8 et les fichiers UTF-16 avec marque d’encodage. Si le texte sans marque est invalide en UTF-8, Plume essaie Windows-1252.

Dans **Images**, le traitement d’un GIF animé produit une image fixe à partir de la première image. Conservez l’original si vous souhaitez garder l’animation.

Les réglages numériques des images acceptent la virgule ou le point, par exemple 85,5 % pour un recadrage. Le flou prolonge les couleurs des bords pour éviter les halos transparents. Le recadrage conserve des pixels entiers. S’il faut retirer un nombre impair de pixels, le pixel supplémentaire est retiré à droite ou en bas. Pour les retouches d’image, l’aperçu se met à jour après une courte pause. Son côté le plus long est limité à 1 280 pixels. L’export utilise les dimensions demandées. Dans un lot, choisissez un fichier pour l’examiner. Après traitement, parcourez les résultats dans le menu de l’archive ZIP.

Pour les vidéos, cliquez sur **Aperçu · 6 s** pour vérifier un extrait, puis sur **Exporter** pour choisir la destination. L’assemblage montre au maximum deux secondes de chacun des trois premiers clips. Les durées et positions acceptent la virgule ou le point, par exemple 2,5 secondes. Les clips sont ajustés selon leurs proportions d’affichage, même pour des pixels non carrés. Les captures PNG et les GIF conservent aussi ces proportions. L’extraction sélectionne l’image affichée au moment demandé. Pour extraire la dernière image, choisissez une position strictement inférieure à la durée du clip. Une vidéo doit contenir une piste d’image pour les effets visuels. **Extraire le son** accepte aussi les MP4 qui contiennent uniquement de l’audio.

**Démarrer à cette position** reprend le temps du lecteur sans l’arrondir au centième de seconde. **Découper** et **Créer un GIF** commencent sur l’image affichée à cet instant. La durée des extraits très courts dépend de la cadence de sortie, notamment pour les GIF à 12 images par seconde. **Vitesse** ajuste la cadence au facteur choisi.

**Redimensionner une vidéo** indique la largeur de sortie avant l’export. Une largeur impaire est arrondie au nombre pair supérieur. Ainsi, 321 pixels donnent 322 pixels. Le recadrage vidéo conserve une largeur et une hauteur paires de deux pixels minimum.

![Comparaison d’un extrait avant et après passage en noir et blanc](comparaison.png)

[Voir les changements par version](CHANGELOG.md)

- **PDF** — 31 outils dont édition avancée, fusion, tri, extraction, rotation, annotations, champs, signets, conversion, compression et OCR.
- **Images** — 13 outils dont conversion par lot, recadrage centré, filtres, filigrane, assemblage, PDF et OCR.
- **Vidéos** — 14 outils dont découpe, assemblage, vitesse, compression, GIF et extraction audio.

## Limites

La conversion Word peut modifier les polices, les tableaux complexes et la pagination. Les scans nécessitent l’OCR. L’aperçu des fichiers Word affiche le texte. Les pièces jointes de type inconnu et certains codecs ne sont pas prévisualisables.

La compression PDF sans perte réorganise le fichier et conserve l’original si le résultat est plus volumineux. Les autres modes transforment les pages en images. L’outil Modifier les signets remplace les signets par une liste simple. Vérifiez le contenu après OCR et détection de pages blanches. Le scanner passe par l’utilitaire du système puis l’import d’une image. L’inversion vidéo est réservée aux clips courts.

## Compilation

Sur macOS Apple Silicon avec les outils de développement Apple, Python 3, Node 24, npm et makensis, lancez dans un clone neuf :

    npm ci
    npm run build

Le script télécharge Electron et FFmpeg, vérifie leurs empreintes, regroupe les ressources locales, teste les traitements et génère les deux installateurs dans dist. Les tests emploient des fichiers synthétiques. Le test vidéo simule la fenêtre d’enregistrement. L’accès à une caméra, à un scanner physique ou à la capture d’écran dépend du matériel et des autorisations système.

## Développement

Créez une branche courte à partir de main avec un préfixe feat/, fix/ ou ci/. Regroupez les changements par fonction dans des commits distincts. Ouvrez une demande de fusion après les tests. Préparez la distribution sur release/X.Y.Z, mettez à jour le journal des changements et associez le tag annoté vX.Y.Z au commit fusionné. Le workflow Windows utilise le tag de départ, le tag cible et le SHA-256 du nouvel installateur. Il vérifie l’installateur publié en préversion avant sa promotion.

Les mentions des dépendances sont dans app/NOTICE.txt. FFmpeg est exécuté comme programme séparé.


## Publication des mises à jour

1. Synchronisez la version X.Y.Z dans les deux package.json, package-lock.json, build.sh et setup.nsi. Mettez à jour le journal puis compilez avec `npm run build`.
2. Depuis la machine de publication de confiance, lancez `npm run sign-release`. Le script utilise la clé privée Ed25519 locale ou le chemin fourni par la variable `PLUME_SIGNING_KEY_FILE`. Gardez une sauvegarde privée chiffrée hors du dépôt. Une clé différente ne sera pas reconnue par les installations existantes.
3. Créez le tag annoté vX.Y.Z sur le commit fusionné. Joignez à la préversion les deux installateurs, `SHA256SUMS.txt` et le manifeste signé `plume-update.json`. Conservez leurs noms. Toute recompilation exige une nouvelle signature.
4. Exécutez le workflow Windows avec les tags cible et précédent et le SHA-256 du fichier EXE. Après validation, marquez la version comme stable et la plus récente. Vérifiez le flux et les deux téléchargements avec `node update-test.cjs --online`.

Pour une distribution indépendante, remplacez l’adresse du dépôt dans app/updates.js et les scripts de publication, puis initialisez votre propre paire avec `node publish-update.cjs --init` dans une copie sans la clé publique d’origine. Seule la clé publique doit être incluse dans l’application.
