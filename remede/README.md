# Petit remède

Un mot par jour entre deux personnes, dans une petite apothicairerie en laque rose. En ligne sur Cloudflare (Worker + base D1).

- `public/` : la page, les dessins (`art.js`), les images du widget
- `src/worker.js` : l'API, les notifications, le rappel du matin
- `schema.sql` : la base
- `tools/images.cjs` : régénère l'icône et les images du widget
- `tools/bundle.cjs` : embarque `public/` dans le Worker (lancé par wrangler)

Mettre à jour : `npx wrangler deploy` depuis ce dossier. En local : `npx wrangler dev`.

Chaque personne entre par son lien secret `/m/<clé>`. Seule l'empreinte des clés est en base ; ne jamais mettre un lien dans ce dépôt, il est public.
