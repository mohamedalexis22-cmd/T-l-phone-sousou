# Tekka Winter : habillage OBS

Ouvre `index.html` pour voir toutes les scènes et le guide.

Lives de tous les jours (pages transparentes, à mettre TOUT EN HAUT, caméra/jeu en dessous) :
- `live-cam.html` : discussion, caméra plein écran. Thème du soir : Interagir > touche T (ou 1 à 5)
- `live-jeu.html` : jeu ou écran partagé + cadre caméra + cadre chat
- `twitter.html` : react X/Twitter, grand cadre pour la fenêtre X + caméra + chat ; touche W (Interagir) pour afficher un tweet en grand
- `pause.html` : on revient tout de suite (`?min=5`)
- `fin.html` : fin du live (`?prochain=demain 21h`)
Messages du bas et compte à rebours J-x : `config.js` (messages, calendrier).

Tournoi :

- `attente.html` : écran d'attente (`?min=5` = compte à rebours 5 min, `?cam=1` = cadre caméra)
- `explication.html` : présentation animée en 9 écrans (flèche droite ou clic, `?auto=20` = défilement auto)
- `tirage.html` : tirage au sort en direct (Interagir, puis touche P pour la régie)
- `affiches.html` : chaque équipe et ses 4 adversaires, change toutes les 60 s (`?t=60`, `?ville=romilly`)
- `bandeau.html` : petit encart transparent à laisser sur tous les lives, change d'équipe toutes les 12 s (`?t=12`, `?pos=bl|br|tl|tr`)

Dans OBS : source Navigateur, Fichier local, 1920x1080. Caméra au-dessus, calée dans le cadre CAMÉRA.
Équipes, dates et règles : `config.js`, puis Actualiser la source.
Garder le dossier entier (assets/ et config.js à côté des pages).
