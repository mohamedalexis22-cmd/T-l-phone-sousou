# Tekka Winter : habillage OBS — édition givre & aurores

Ouvre `index.html` pour voir toutes les scènes et le guide. Le fichier séparé `apercu-tekka-winter.html` permet de parcourir les scènes et d’essayer un tirage de démonstration sans toucher aux données du vrai tournoi.

Toute la direction artistique est glacée : bleu électrique, givre, étoiles, neige, lumière cyan. Les zones de caméra, capture et chat restent transparentes dans les overlays OBS réels.

Lives de tous les jours (pages transparentes, à mettre TOUT EN HAUT, caméra/jeu en dessous) :
- `live-cam.html` : discussion, caméra plein écran. Thème du soir : Interagir > touche T (ou 1 à 5)
- `live-jeu.html` : jeu ou écran partagé + cadre caméra + cadre chat
- `twitter.html` : react X/Twitter, grand cadre pour la fenêtre X + caméra + chat ; touche W (Interagir) pour afficher un tweet en grand
- `pause.html` : on revient tout de suite (`?min=5`)
- `fin.html` : fin du live (`?prochain=demain 21h`)
Messages du bas et compte à rebours J-x : `config.js` (messages, calendrier).

Tournoi :

- `attente.html` : écran d'attente (`?min=5` = compte à rebours 5 min, `?cam=1` = cadre caméra)
- `explication.html` : présentation animée en 14 écrans (flèche droite ou clic, `?auto=20` = défilement auto)
- Ordre du live : introduction (1), dates (2), équipes (3), poule unique (4), barème (5), qualifications (6), phase finale (7), champions (8), grande finale (9), équipement et accès (10), discipline (11), règles de jeu (12), fautes et cartons (13), place au tirage (14). Flèche gauche/droite pour naviguer, Fin pour aller au tirage.
- `tirage.html` : tirage 100 % automatique et animé (Interagir, touche P pour choisir la ville ; A pour lancer / mettre en pause ; Espace pour un match)
- `affiches.html` : chaque équipe et ses 4 adversaires, change toutes les 60 s (`?t=60`, `?ville=romilly`)
- `match.html` : overlay du match en direct (caméra du terrain EN DESSOUS). Tableau des scores en haut au centre avec le logo Tekka Winter, classement en temps réel à droite, animation « BUT ! » à chaque but, bandeau du bas avec le match en cours, les derniers résultats et les réseaux de la Tekka.
- `regie.html` : la régie des matchs, à mettre dans une scène à part qui ne passe JAMAIS en live (ex. scène « Régie »). Clic droit sur la source > Interagir. Choisir la ville et le match, BUT pour chaque équipe, « Fin du match » pour enregistrer, retards −2 pts. Un aperçu montre ce que voient les spectateurs. Raccourcis : 1 = but équipe 1, 2 = but équipe 2, C = classement. `?classement=0` pour ne jamais afficher le classement.
- Classement modifiable : dans `regie.html`, section « Classement · modifiable », clique sur une équipe puis corrige avec − / + (points, matchs, gagnés, nuls, perdus, buts pour, buts contre). Les corrections s'ajoutent aux résultats enregistrés et s'affichent partout ; « Annuler toutes les corrections » remet l'équipe au calcul automatique.
- Matchs officiels de poule : `config.js` > villes > troyes > `matchs` (24 matchs, dans l'ordre du jour). Ils remplacent le tirage pour cette ville : régie (« Matchs du tirage »), prochains matchs du bandeau, affiches et bandeau des adversaires.
- `phase-finale.html` : tableau de la phase finale en plein écran (affiches et horaires des quarts dans `config.js` > villes > phaseFinale, sinon 1er–8e, 4e–5e, 2e–7e, 3e–6e ; puis demies et finale), qui alterne toutes les 15 s avec les meilleurs buteurs (`?t=15`, `?ville=romilly`).
- Régie, phase finale : clique sur « Quart 1 », « Demie 1 »… pour lancer le match ; en cas d'égalité, choisis le vainqueur aux tirs au but avant « Fin du match ». Le vainqueur passe tout seul au tour suivant.
- Régie, buteurs : tape le numéro du maillot sur le pavé, puis BUT. Le numéro s'affiche dans l'animation et alimente les meilleurs buteurs.
- Scène du match : le panneau de droite tourne toutes les 15 s entre classement, meilleurs buteurs et phase finale (`?t=15`).
- Bandeau du bas : match en cours, prochains matchs, derniers résultats, réseaux.
- Style d'habillage du match (régie > « Style d'habillage du match ») : **Poster** (écussons en biais et couleurs des clubs, par défaut), **Grands écussons**, **Ligne** (fin et sombre), ou **Givre** (l'habillage Tekka Winter d'avant). Inspiré des habillages « télé » du skin FM Heffem : tableau des scores qui affiche « BUT ! » à la place du nom, classement en direct avec la ligne de l'équipe qui joue mise en avant, meilleurs buteurs avec « +1 », bandeau de but (« 2e but du tournoi »), bandeau de carton, tirs au but. Le panneau de droite passe tout seul aux buteurs après un but. Couleurs des équipes : `assets/broadcast.js` (CLUB).
- Habillage du match (tout se pilote dans `regie.html`) :
  - Avant-match : saisis les compositions (une ligne par joueur « numéro nom », les 5 premiers = titulaires), puis « Afficher la fiche d'avant-match » (35 s) : écussons, place au classement, bilan, compositions, buteurs.
  - Pavé « N° du joueur » : sert pour les buts, les cartons et l'homme du match. Le nom du joueur (s'il est dans la compo) s'affiche aussi.
  - Cartons : jaune / rouge par équipe. Rouge (ou 2e jaune du même numéro) = compteur « À 4 » de 2 min sous le tableau des scores, qui s'arrête tout seul après 2 min ou au premier but encaissé.
  - Chrono : à afficher ou non ; compte à rebours selon la phase (poule 10 min, quarts/demies 2 × 10, finale 2 × 15), rouge à la dernière minute.
  - Tirs au but en direct (phase finale) : Marqué / Raté tir par tir ; le vainqueur est trouvé tout seul (3 tirs chacun puis mort subite).
  - Fin du match : écran de fin automatique (25 s) avec score, buteurs et place au classement (ou qualifié / champion en phase finale). Alertes automatiques « Qualifié pour les quarts » / « Éliminé » quand c'est mathématique.
  - Homme du match (12 s), rappel des réseaux (12 s), « Cacher l'écran en cours ».
  - Pronostic du chat Twitch : « Lancer le pronostic », les spectateurs tapent !1 ou !2, « Clore les votes ». Lecture du chat sans compte (chaîne prise dans `twitch` de config.js, ou `chaineTwitch`).
- `classement.html` : classement plein écran en temps réel (victoire 3, nul 1, défaite 0, retard −2). Suit la ville choisie dans la régie (menu « Ville du tournoi »). `?ville=romilly` pour forcer une ville, `?alterner=1` pour alterner les deux villes.
- Toutes les scènes de live : « EN DIRECT » est maintenant en bas à gauche, et le bandeau du bas fait défiler le match en cours + les derniers résultats + les réseaux de la Tekka avec leurs logos (liste `reseaux` dans `config.js`).
- `bandeau.html` : petit encart transparent à laisser sur tous les lives, change d'équipe toutes les 12 s (`?t=12`, `?pos=bl|br|tl|tr`)

Dans OBS : source Navigateur, Fichier local, 1920x1080. Caméra au-dessus, calée dans le cadre CAMÉRA.
Équipes, dates et règles : `config.js`, puis Actualiser la source.
Garder le dossier entier (assets/ et config.js à côté des pages).


## Liste officielle (23 équipes)
- Romilly (11) : Panama, Nigeria, Norvège, Chine, Mexique, Brésil, RD Congo, Japon, Portugal, Tekka 1, Tekka 2.
- Troyes (12) : Panama, Norvège, Chine, Brésil, Maroc, Algérie, Canada, Suède, Corée du Sud, Portugal, France, Tekka.
Les écussons proviennent des 16 logos transmis. Les deux Tekka de Romilly sont indépendantes (Tekka 1 / Tekka 2). Les résultats déjà enregistrés avec les 23 équipes sont conservés. Une remise à zéro de la ville se fait uniquement dans la régie, avec double confirmation. Les polices sont intégrées et fonctionnent hors ligne.

## Tirage automatique

1. Ouvre la régie (P) et choisis Romilly ou Troyes.
2. Cache la régie (P), puis appuie sur A pour lancer. Le logo de l’adversaire défile pendant environ 3,7 secondes avant révélation. Chaque match reste affiché environ 1,9 seconde avant le suivant.
3. A met en pause après la révélation en cours ; Espace tire un seul match. Une fois la ville terminée, choisis l’autre ville.
4. 22 matchs à Romilly, 24 à Troyes. Chaque équipe rencontre 4 adversaires distincts. Les affiches et bandeaux lisent les résultats enregistrés.

## Durée des matchs et règlement sportif

- Poules du samedi : 10 min par match, 5 min entre deux matchs. Romilly : 22 matchs ; Troyes : 24 matchs.
- Règlement Tekka : 5 contre 5, changements illimités, touches au pied à jouer rapidement sans délai fixe, passes au gardien autorisées, penalty à 6 m, cartons. Les corners, coups francs et sorties de but restent soumis à 4 secondes, ainsi que le jeu du gardien dans sa moitié.
- Carton rouge : exclusion limitée au match en cours ; toute sanction supplémentaire relève du comité exécutif. L’équipe joue à 4 pendant 2 minutes ou jusqu’à un but encaissé avant ce délai, puis un remplaçant entre.
- Temps courant, tacle glissé interdit hors gardien dans sa surface, penalty MLS (3 tentatives par équipe puis mort subite) en phase finale. Match nul autorisé en poule.
- L’écran d’attente intègre l’affiche officielle intégrale transmise, sans modifier les visages ni les sponsors.

## Durées des phases finales

- Dimanche (Romilly et Troyes) : 4 quarts et 2 demies de 15 minutes ; finale de secteur en 2 × 10 minutes ; 5 minutes de transition entre matchs.
- Grande finale du 10 janvier : 2 × 20 minutes.
