# Historique

## 1.4.6

Plume Studio 1.4.6 corrige les sept problèmes reproduits en 1.4.5 et apporte quatre améliorations pour les images et les textes.

### PDF

- **Fusionner** et **Dossier de candidature** conservent les signets et les pièces jointes intégrées aux PDF. Vérifiez les annexes avant de partager un document.
- **Superposer** associe les pages dans l’ordre. Le deuxième PDF doit avoir autant de pages que le premier ou une seule page à répéter. Les autres combinaisons sont refusées pour éviter de perdre ou de répéter des informations.
- **Extraire les pièces jointes** utilise le nom et l’extension du fichier quand son libellé est différent. Le ZIP distingue les homonymes.
- **Ajouter du texte**, **Annoter** et **Champ de formulaire** demandent un numéro de page entier. Les coordonnées acceptent toujours les décimales.

### Vidéos

- **Vitesse** ajuste aussi la cadence. Un clip de trois secondes à deux images par seconde dure désormais six secondes à × 0,5 et une seconde et demie à × 2.
- **Démarrer à cette position** garde la valeur du lecteur sans l’arrondir au centième de seconde.
- **Découper** et **Créer un GIF** prennent en compte l’image déjà affichée au début de l’extrait, y compris la dernière du clip. La durée reste limitée par la précision d’une image, notamment pour les GIF à 12 images par seconde.

### Images et textes

- L’onglet **Images** prévient avant le traitement d’un GIF que seule la première image d’une animation sera conservée.
- **Flouter** traite les grands panoramas par zones. L’export a été vérifié sur une image de 32 000 × 24 pixels.
- La conversion des **TXT** conserve les tabulations, les espaces répétés et les retours à la ligne, y compris les retours chariot seuls.
- L’aperçu et la conversion des **TXT** lisent l’UTF-8 et l’UTF-16 avec marque d’encodage. Si le texte sans marque n’est pas en UTF-8 valide, Plume utilise Windows-1252.

Pour récupérer un contenu manquant dans un ancien export, recommencez depuis vos fichiers d’origine.

La recherche automatique ou **Mises à jour → Vérifier maintenant** permet de trouver la version stable. Les installateurs Mac Apple Silicon et Windows x64 sont fournis sans certificat de distribution Apple ou Microsoft.

## 1.4.5

Plume Studio 1.4.5 corrige les neuf problèmes reproduits sur la version 1.4.4 et améliore trois saisies.

### PDF et texte

- **Superposer** conserve les champs de formulaire standard et les notes du deuxième PDF, même si sa page ne contient que des champs.
- **Trier les pages**, **Supprimer des pages** et **Retirer les pages blanches** conservent les propriétés, les pièces jointes et les signets des pages gardées. Vérifiez les annexes avant de partager un PDF.
- **Convertir en PDF** et **Dossier de candidature** utilisent les polices locales pour les noms internationaux. Les essais couvrent notamment Łódź, Αθήνα et 東京.
- **OCR bilingue** conserve les symboles € reconnus dans le texte recherchable du PDF.
- **Ajouter du texte**, **Annoter** et **Champ de formulaire** affichent les mêmes positions avec un point ou une virgule.

### Images et vidéos

- **Flouter** préserve l’opacité des bords d’une image uniforme.
- **Extraire une image** sélectionne l’image affichée à la position demandée, même entre deux changements d’image.
- Les **captures PNG et les GIF** gardent les proportions d’affichage des vidéos à pixels non carrés.
- Les effets vidéo refusent un fichier uniquement sonore. **Extraire le son** reste disponible.

### Saisie

- Une page citée plusieurs fois dans la sélection de **Rotation** ne tourne qu’une fois.
- **Numéroter** exige un premier numéro entier de 0 à 99 999.
- **Redimensionner une vidéo** indique la largeur de sortie avant l’export, y compris l’arrondi de 321 à 322 pixels.

Pour récupérer un contenu manquant dans un ancien export, recommencez depuis vos fichiers d’origine. La prise en charge des polices et des annotations complexes peut varier selon le document.

Mise à jour proposée depuis **Mises à jour → Vérifier maintenant** ou par la recherche automatique. Les installateurs Mac Apple Silicon et Windows x64 sont fournis sans certificat de distribution Apple ou Microsoft.

## 1.4.4

Cette version corrige les huit problèmes reproduits pendant la vérification de Plume Studio 1.4.3.

### Documents PDF

- **Liens internes** — Les liens suivent le nouvel ordre des pages. Si la page ciblée est écartée, le lien est supprimé pour éviter de réintroduire son contenu dans le fichier.
- **Métadonnées** — Les modifications du titre, de l’auteur et du sujet sont répercutées dans les propriétés classiques et dans le bloc XMP existant. Si ce bloc est illisible, Plume interrompt la modification.
- **Organiser les pages** — Les signets suivent les pages conservées.
- **Pages par feuille** — Les notes créées avec Annoter conservent leur texte et leur position sur les planches de 2, 4 et 9 pages, y compris après rotation.
- **Convertir en PDF** — Les accents français encodés séparément des lettres sont recomposés lors de la conversion d’un fichier TXT.

### Images et vidéos

- **Recadrer une image** — Le recadrage respecte les pixels entiers, même quand la largeur ou la hauteur conservée est impaire.
- **Assembler des vidéos** — Les clips à pixels non carrés gardent leurs proportions d’affichage.
- **Extraire une image** — L’aperçu et l’export récupèrent la dernière image encore affichée juste avant la fin d’un clip dont la durée est connue.

**Pour les documents sensibles**, recréez depuis les originaux les anciens exports concernés. La mise à jour ne modifie aucun fichier déjà créé. Vérifiez aussi les pièces jointes, le texte et les propriétés personnalisées avant un partage. Ces outils ne garantissent pas une anonymisation complète.

La mise à jour est disponible depuis **Mises à jour → Vérifier maintenant** ou par la recherche automatique. Les installateurs Mac Apple Silicon et Windows x64 sont fournis sans certificat de distribution Apple ou Microsoft.

## 1.4.3

Cette version corrige les neuf problèmes reproduits pendant la vérification de Plume Studio 1.4.2.

### Documents PDF

- **Pages par feuille** conserve les champs interactifs et leurs valeurs dans les grilles de 2, 4 et 9 pages, y compris les pages tournées ou composées uniquement de champs.
- **Fusionner, Organiser et Extraire** conservent les formulaires standard. Les champs homonymes de deux documents et les champs d’une page dupliquée reçoivent des noms distincts pour rester indépendants.
- **Organiser les pages** conserve aussi les propriétés du document et ses pièces jointes.
- **Métadonnées** affiche le titre, l’auteur et le sujet existants. Seuls les champs modifiés sont mis à jour. Vider volontairement un champ efface sa valeur.
- **Retirer les pages blanches** conserve les textes, les annotations et les motifs très pâles. Une page de scan légèrement grisée peut donc rester dans le résultat.
- **Éditeur PDF avancé** accepte les espaces fines insécables des montants en français et les convertit en espaces ordinaires pour les polices standard.
- **Aperçu et export** s’ouvre sur la page active de l’éditeur.

### Images et vidéos

- Les réglages numériques des images acceptent la virgule ou le point, par exemple 85,5 %.
- Le recadrage des vidéos conserve au moins deux pixels par axe, y compris pour un recadrage à 1 %.

Les tests de formulaire portent sur les champs de texte et les cases à cocher standard. Si un ancien export est incomplet, recommencez depuis l’original. La mise à jour ne répare pas les fichiers déjà exportés.

Mise à jour proposée depuis **Mises à jour → Vérifier maintenant** ou par la recherche automatique. Les installateurs Mac Apple Silicon et Windows x64 sont fournis sans certificat de distribution Apple ou Microsoft.

## 1.4.2

Cette version corrige quatre problèmes PDF signalés en 1.4.1.

- **Organiser les pages** attend la lecture de la liste complète avant d’exporter. Vous pouvez lancer l’aperçu dès l’ouverture du PDF, sans attendre toutes les vignettes.
- **Format de page** conserve les champs de formulaire PDF standard et leurs valeurs. Les tests vérifient que le texte et les cases à cocher restent visibles et modifiables en A4, A3 et Lettre, y compris sur une page tournée ou recadrée.
- **Pièces jointes** garde les fichiers dont les noms deviennent identiques dans le ZIP. Les copies reçoivent un suffixe comme `(2)` avant l’extension.
- **Éditeur PDF avancé** rouvre le brouillon sur la dernière page consultée. Les anciens brouillons sans numéro de page restent compatibles et s’ouvrent à la première page.

Si un ancien export est incomplet, refaites-le à partir du PDF d’origine. La mise à jour ne modifie pas les fichiers déjà exportés.

Pour mettre à jour Plume Studio, utilisez **Mises à jour → Vérifier maintenant** ou laissez la recherche automatique activée. Les installateurs Mac Apple Silicon et Windows x64 sont fournis sans certificat de distribution Apple ou Microsoft.

## 1.4.1

Cette version corrige les problèmes d’aperçu et d’export rencontrés pendant la vérification des 58 outils.

- **PDF** — Une nouvelle découpe respecte le cadre visible. La rotation et le recadrage sont pris en compte pour les planches, les changements de format, les superpositions, les filigranes et les numéros de page. L’original et l’aperçu du résultat peuvent avoir des nombres de pages différents.
- **Éditeur PDF** — Une confirmation protège les modifications quand vous retirez ou remplacez le document. Les champs dupliqués reçoivent des noms distincts. Les boutons Annuler et Rétablir suivent les changements de propriétés.
- **Images** — L’aperçu reproduit les agrandissements dans la limite de 1 280 pixels. Les fichiers individuels ont un nom simplifié. La caméra s’arrête si vous quittez l’atelier avant la fin de la demande d’accès.
- **Vidéos** — Une découpe après la fin du clip signale une erreur et préserve le fichier de destination. L’extraction audio indique si le clip est muet. Les positions et durées acceptent la virgule décimale.

Dans **Mises à jour**, choisissez **Vérifier maintenant** ou laissez la recherche automatique active. Installateurs Mac Apple Silicon et Windows x64 sans certificat de distribution Apple ou Microsoft.

Pour retirer une information confidentielle d’une copie PDF, utilisez **Masquer** dans l’éditeur avancé. Le recadrage conserve le contenu hors cadre dans le fichier.

## 1.4.0

Ouvrez **Éditeur PDF avancé** depuis l’accueil ou l’onglet **PDF**.

- Cliquez sur **Corriger** pour modifier un bloc de texte horizontal détecté. Ajustez la police, la couleur, le style et la taille. La correction utilise des polices latines standard et peut changer la mise en page. Les scans nécessitent l’OCR.
- Surlignez, dessinez, ajoutez des flèches, des cadres, du texte, des images ou une signature manuscrite. Créez des champs de texte et des cases à cocher interactives.
- Déplacez et redimensionnez les ajouts, annulez ou rétablissez vos gestes et vérifiez le résultat avant l’export.

**Masquer** convertit toutes les pages du PDF exporté en images. Le résultat perd le texte sélectionnable, les liens, les pièces jointes et les champs interactifs. L’original et le brouillon local restent accessibles. Les images et signatures dessinées sont conservées en clair avec le brouillon si la sauvegarde est active.

Mise à jour automatique depuis Plume Studio 1.2 ou ultérieur. Installateurs Mac Apple Silicon et Windows x64 sans certificat de distribution Apple ou Microsoft.

## 1.3.0

- Nouvel accueil avec accès rapide aux trois ateliers, recherche parmi 57 outils et historique des outils récents.
- Thèmes clair, sombre ou synchronisé avec le système. Ajoutez vos outils aux favoris avec l’étoile.
- Brouillons automatiques et locaux pour reprendre les réglages, la sélection des fichiers et l’ordre des pages. L’enregistrement persistant est désactivable dans **Brouillons**.
- Dans **Organiser les pages**, annulez et rétablissez les changements avec les boutons ou les raccourcis clavier.

Chaque outil conserve un brouillon. Gardez les originaux à leur emplacement et enregistrez les résultats utiles. Les captures non enregistrées restent en mémoire pendant la session.

Distribué via les mises à jour automatiques de Plume Studio 1.2 et versions ultérieures. Installateurs Mac Apple Silicon et Windows x64 sans certificat de distribution Apple ou Microsoft.

## 1.2.1

- Les aperçus des retouches d’image sont limités à 1 280 pixels sur le plus grand côté. L’export utilise la résolution demandée.
- Les lots PDF et image affichent leur progression. Le bouton Annuler arrête le traitement après l’étape en cours.
- Les outils de conversion libèrent la mémoire des pages traitées. Le tri et la suppression de pages sont optimisés.
- La recherche ne ferme plus un outil contenant des fichiers. Le réglage des mises à jour se synchronise dès sa réactivation.

Mac Apple Silicon et Windows x64. Les mises à jour disposent d’une signature Plume Studio. Les installateurs restent sans certificat de distribution Apple ou Microsoft.

## 1.2.0

**Installez cette version une fois si vous utilisez la 1.0 ou la 1.1.** Les versions antérieures ne possèdent pas de programme de mise à jour.

- Recherche de la version stable sur GitHub au démarrage puis toutes les six heures.
- Téléchargement en arrière-plan et vérification de la signature Ed25519 du manifeste, de la taille et de l’empreinte SHA-256 du paquet.
- Installation à la fermeture ou via **Mises à jour → Installer et redémarrer**. Si macOS refuse le remplacement automatique, le programme propose d’ouvrir le paquet vérifié avec l’installateur système.
- Option de désactivation et bouton **Vérifier maintenant**. Hors ligne, les outils restent utilisables.

Les installateurs Mac Apple Silicon et Windows x64 n’ont pas de certificat de distribution Apple ou Microsoft. La signature des mises à jour est propre à Plume Studio.

## 1.1.0

- **PDF** — feuilleter et agrandir les pages, les réorganiser par glisser-déposer, les dupliquer et revenir en arrière. Plusieurs textes, annotations ou champs peuvent être placés pendant une même opération.
- **Conversion** — titres, listes, tableaux et images de base à l’import DOCX. À l’export Word, le texte est réparti par page et les tailles de caractères sont estimées. Une option de compression sans perte conserve le texte et les liens.
- **Images** — aperçu avant et après mis à jour lors des réglages. Sélection d’un élément dans un lot et consultation des résultats dans les archives ZIP.
- **Vidéo** — extraits d’essai, progression et annulation. Le montage adapte la résolution et les pistes sonores des clips en paysage, portrait ou carré.
- **Validation** — tests du rendu dans la fenêtre Electron, décodage des sorties vidéo et contrôle du programme d’installation Windows avec GitHub Actions.

## 1.0.0

Première distribution de Plume Studio avec 30 outils PDF, 13 outils image et 14 outils vidéo.
