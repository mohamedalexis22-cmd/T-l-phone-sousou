# Tekka Winter — cartes d'accès vestiaire

Chaque joueur a sa carte **Apple Wallet** avec un QR code unique.
À l'entrée du vestiaire, on scanne : **vert ✅** si c'est son créneau, **rouge ⛔** sinon
(trop tôt, créneau terminé, éliminé, bloqué, fausse carte).

| Page | Adresse | Pour qui |
|---|---|---|
| Admin | `/` | l'organisation (mot de passe admin) |
| Scanner | `/scan` | la personne à l'entrée du vestiaire (code scanner) |
| Carte en direct | `/c/<code secret>` | le joueur (lien perso, couleur en temps réel) |

## La règle d'accès
1. Joueur **éliminé** → rouge (sa carte Wallet est désactivée).
2. **Forcé rouge / vert** par l'admin → rouge / vert.
3. Sinon, vert **uniquement pendant un de ses créneaux** :
   - avant : « TROP TÔT — créneau à 17:00 »
   - après : « CRÉNEAU TERMINÉ »
   - sans créneau : « PAS DE CRÉNEAU »

C'est **le scan qui fait foi**. Il vérifie en direct sur le serveur, donc une capture d'écran
d'une carte verte ne sert à rien.

## Les cartes Apple Wallet (WalletWallet, gratuit)
- Création : sélectionne les joueurs → « 💳 Créer cartes Wallet ». Environ 40 cartes par minute (173 joueurs ≈ 5 min).
- Couleur automatique, réglable dans ⚙︎ : la carte passe au vert au début du créneau et au rouge à la fin.
  Le joueur reçoit une notification « Vestiaire : 🟢 ACCÈS ».
- Offre gratuite : **1 000 opérations par mois**. Une création = 1 et un changement de couleur ou de créneaux = 1.
  La désactivation d'un joueur éliminé est gratuite. Le compteur est affiché dans l'admin.
- Conseil : mets les créneaux **avant** de créer les cartes.
- Si le quota est atteint, les cartes ne changent plus de couleur, mais **le scanner marche toujours**.
- ⚠️ L'offre gratuite WalletWallet est réservée à un usage non commercial. S'il y a des inscriptions payantes ou des sponsors,
  prends l'essai gratuit de 7 jours ou l'offre Pro le temps du tournoi.

## Import CSV
Une ligne par joueur : `nom;équipe;téléphone;début;fin` (téléphone, début et fin sont facultatifs).
Dates au format `2027-01-10 17:00` ou `10/01/2027 17:00`, à l'heure de Paris.
On peut coller directement depuis Excel ou Google Sheets.

## En ligne
https://tekka-winter.tekka-winter.workers.dev (admin) · `/scan` (scanner)

## Mise en ligne (gratuit, Cloudflare Workers + D1)
```bash
npm install
npx wrangler d1 create tekka-winter      # copier le database_id dans wrangler.toml
npm run db:init
npx wrangler secret put ADMIN_PASSWORD   # mot de passe de l'admin
npx wrangler secret put SCAN_PIN         # code du scanner (vestiaire)
npx wrangler secret put SESSION_SECRET   # une longue chaîne aléatoire
npx wrangler secret put WW_API_KEY       # clé WalletWallet (ww_live_…)
npm run deploy
```
Les pages de `public/` sont intégrées au worker par `build-assets.mjs` (lancé automatiquement par wrangler).
La tâche planifiée (toutes les minutes) s'installe avec le déploiement.

## Test en local
```bash
npm install && npm run db:init:local
# .dev.vars : ADMIN_PASSWORD=…  SCAN_PIN=…  SESSION_SECRET=…  (WW_API_KEY facultatif)
npm run dev      # http://localhost:8787 ; déclencher la tâche : curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"
```

## Fichiers
- `src/worker.js` : API, synchro WalletWallet, tâche planifiée
- `src/time.js` : fuseau horaire et règle vert/rouge
- `build-assets.mjs` : intègre `public/` dans le worker
- `public/` : admin (`index.html`, `admin.js`), scanner (`scan.html`, `scan.js`), carte joueur (`card.html`)
- `schema.sql` : base de données
