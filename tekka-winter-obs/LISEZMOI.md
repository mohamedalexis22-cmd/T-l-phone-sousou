# Tekka Winter : habillage OBS

Ouvre `index.html` pour voir les 4 scènes et le guide.

- `attente.html` : écran d'attente (`?min=5` = compte à rebours 5 min, `?cam=1` = cadre caméra)
- `explication.html` : présentation animée en 9 écrans (flèche droite ou clic, `?auto=20` = défilement auto)
- `tirage.html` : tirage au sort en direct (Interagir, puis touche P pour la régie)
- `affiches.html` : chaque équipe et ses 4 adversaires, change toutes les 60 s (`?t=60`, `?ville=romilly`)
- `bandeau.html` : petit encart transparent à laisser sur tous les lives, change d'équipe toutes les 12 s (`?t=12`, `?pos=bl|br|tl|tr`)

Dans OBS : source Navigateur, Fichier local, 1920x1080. Caméra au-dessus, calée dans le cadre CAMÉRA.
Équipes, dates et règles : `config.js`, puis Actualiser la source.
Garder le dossier entier (assets/ et config.js à côté des pages).
