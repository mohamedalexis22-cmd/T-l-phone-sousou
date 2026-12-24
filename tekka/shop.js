{
const C = window.TEKKA, $ = s => document.querySelector(s), main = $('#contenu');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eur = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const load = (st, k, d) => { try { return JSON.parse(window[st].getItem(k)) ?? d } catch { return d } };
const save = (st, k, v) => { try { window[st].setItem(k, JSON.stringify(v)) } catch {} };
const prod = id => C.produits.find(p => p.id === id);
const img = (p, extra = '') => `<img src="${esc(p.src)}" alt="${esc(p.alt)}" ${extra}>`;
const liv = l => l.prix ? eur(l.prix) : 'Gratuit';

/* ── Panier ── */
let cart = load('localStorage', 'tekka-panier', []);
cart = Array.isArray(cart) ? cart.filter(l => prod(l.id)?.tailles.includes(l.taille) && l.qte > 0) : [];
const count = () => cart.reduce((n, l) => n + l.qte, 0);
const subtotal = () => cart.reduce((n, l) => n + l.qte * prod(l.id).prix, 0);
const lines = edit => cart.map((l, i) => { const p = prod(l.id); return `<div class="line">
  <img src="${esc(p.photos[0].src)}" alt=""><div><b>${esc(p.nom)}</b><br><span class="dim">Taille ${esc(l.taille)}${edit ? '' : `, quantité ${l.qte}`}</span>
  ${edit ? `<div class="qty"><button type="button" data-q="${i},-1" aria-label="Retirer un article">−</button><span>${l.qte}</span><button type="button" data-q="${i},1" aria-label="Ajouter un article">+</button></div>` : ''}</div>
  <b>${eur(p.prix * l.qte)}</b></div>` }).join('');
function drawCart() {
  save('localStorage', 'tekka-panier', cart);
  $('#count').textContent = count();
  $('#cart-body').innerHTML = cart.length ? `${lines(true)}<div class="cart-foot">
    <div class="total big"><span>Sous-total</span><span>${eur(subtotal())}</span></div>
    <p class="dim">Livraison choisie à l'étape suivante.</p>
    <a class="btn wide" href="#commande" data-close>Commander</a></div>`
    : `<p class="dim">Ton panier est vide.</p><p style="margin-top:20px"><a class="btn" href="#shop" data-close>Voir le shop</a></p>`;
}

/* ── Contact ── */
const channels = [
  C.instagram && { nom: 'Instagram', txt: '@' + C.instagram, url: () => `https://ig.me/m/${encodeURIComponent(C.instagram)}`, copy: true, profile: `https://www.instagram.com/${encodeURIComponent(C.instagram)}/` },
  C.whatsapp && { nom: 'WhatsApp', txt: '+' + C.whatsapp, url: m => `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(m)}`, profile: `https://wa.me/${C.whatsapp}` },
  C.email && { nom: 'E-mail', txt: C.email, url: m => `mailto:${C.email}?subject=${encodeURIComponent('Commande Tekka Winter')}&body=${encodeURIComponent(m)}`, profile: `mailto:${C.email}` }
].filter(Boolean);
const missing = `<p class="note">Contact à renseigner : ajoute ton Instagram, ton WhatsApp ou ton e-mail dans <b>config.js</b>, ils s'afficheront ici.</p>`;
$('#foot-contact').innerHTML = channels.map(c => `<a href="${esc(c.profile)}">${c.nom}</a>`).join('<br>');

/* ── Pages ── */
const shipping = () => `<div class="ship">${C.livraisons.map(l => `<div><span>${esc(l.nom)}</span><b>${liv(l)}</b></div>`).join('')}</div>`;
const pages = {
  accueil() {
    const p = C.produits[0], d = p.photos[1] ?? p.photos[0];
    return `<section class="hero">${C.lookbook.slice(0, 3).map((f, i) => img(f, i === 1 ? 'class="main"' : '')).join('')}
      <div><span><h1>${esc(p.nom)}</h1><p>${eur(p.prix)}</p></span><a class="btn" href="#${esc(p.id)}">Voir le maillot</a></div></section>
      <section class="page drop">${img(d, 'loading="lazy"')}<div><h2>Entre football et streetwear</h2><p>${esc(p.description)}</p>${shipping()}
      <p style="margin-bottom:0"><a class="btn alt" href="#lookbook">Voir le lookbook</a></p></div></section>`;
  },
  shop: () => `<section class="page"><h1>Shop</h1><div class="grid ${C.produits.length === 1 ? 'solo' : ''}">${C.produits.map(p => `
    <a class="card" href="#${esc(p.id)}"><span class="pics">${p.photos.slice(0, 2).map(f => img(f)).join('')}</span>
    <span class="row"><span>${esc(p.nom)}</span><span>${eur(p.prix)}</span></span></a>`).join('')}</div></section>`,
  lookbook: () => `<section><h1 class="page" style="padding-bottom:20px;max-width:none">Lookbook</h1><div class="look">${C.lookbook.map((f, i) => `<button type="button" data-view="lookbook,${i}">${img(f)}</button>`).join('')}</div></section>`,
  contact: () => `<section class="page contact"><div><h1>Contact</h1><p>Une question sur une taille, une commande ou une remise en main propre à Romilly ou Troyes ? Écris-nous.</p>
    ${channels.length ? `<div class="ship">${channels.map(c => `<div><span>${c.nom}</span><a href="${esc(c.profile)}">${esc(c.txt)}</a></div>`).join('')}</div>` : `<div style="margin-top:24px">${missing}</div>`}</div>
    ${img(C.lookbook.at(-1))}</section>`,
  commande: () => cart.length ? checkout() : `<section class="page"><h1>Ton panier est vide</h1><a class="btn" href="#shop">Voir le shop</a></section>`
};
const product = p => `<section class="page product"><div class="gallery" tabindex="0" aria-label="Photos du maillot">${p.photos.map((f, i) => `<button type="button" data-view="${esc(p.id)},${i}">${img(f)}</button>`).join('')}</div>
  <form class="info" id="add" data-id="${esc(p.id)}"><div><h1>${esc(p.nom)}</h1><p class="price">${eur(p.prix)}</p></div>
  <p>${esc(p.description)}</p>
  <fieldset><legend>Taille</legend><div class="sizes">${p.tailles.map(t => `<label><input type="radio" name="taille" value="${esc(t)}" id="t-${esc(t)}" required ${p.epuise.includes(t) ? 'disabled' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>
  <button class="btn wide" ${p.tailles.every(t => p.epuise.includes(t)) ? 'disabled>Épuisé' : '>Ajouter au panier'}</button>
  <p>${esc(p.mannequins)}</p><ul>${p.details.map(d => `<li>${esc(d)}</li>`).join('')}</ul>${shipping()}</form></section>`;

/* ── Commande ── */
let draft = load('sessionStorage', 'tekka-commande', {}), sent = null;
const mode = () => C.livraisons.find(l => l.id === draft.livraison) ?? C.livraisons[0];
const total = () => subtotal() + mode().prix;
const field = (id, label, attrs) => `<label for="${id}">${label}<input id="${id}" name="${id}" value="${esc(draft[id])}" required ${attrs}></label>`;
const totals = () => `<div class="total"><span>Sous-total</span><span>${eur(subtotal())}</span></div><div class="total"><span>${esc(mode().nom)}</span><span>${liv(mode())}</span></div><div class="total big"><span>Total</span><span>${eur(total())}</span></div>`;
const checkout = () => `<section class="page"><h1>Commande</h1><div class="checkout"><form id="order">
  <fieldset><legend>Tes coordonnées</legend><div class="fields">
    ${field('prenom', 'Prénom', 'autocomplete="given-name"')}${field('nom', 'Nom', 'autocomplete="family-name"')}
    ${field('mail', 'E-mail', 'type="email" autocomplete="email"')}${field('tel', 'Téléphone', 'type="tel" autocomplete="tel" pattern="[0-9 +.]{10,}" title="Au moins 10 chiffres"')}</div></fieldset>
  <fieldset><legend>Livraison</legend>${C.livraisons.map(l => `<label class="opt"><input type="radio" name="livraison" id="l-${esc(l.id)}" value="${esc(l.id)}" ${l === mode() ? 'checked' : ''}><span>${esc(l.nom)}</span><b>${liv(l)}</b></label>`).join('')}
  <div id="relay"><p id="relay-help">Choisis ton Point Relais sur la carte.</p><div id="mr"></div>
    <label class="field" for="relais">Ton Point Relais<input id="relais" name="relais" value="${esc(draft.relais)}" placeholder="Nom, adresse, code postal et ville"></label></div></fieldset>
  <button class="btn wide">Valider ma commande</button></form>
  <aside><h2>Récapitulatif</h2>${lines(false)}<div id="totals">${totals()}</div></aside></div></section>`;

const script = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s) });
let mrReady;
async function relay() {
  const box = $('#relay'); if (!box) return;
  const on = !!mode().relais, input = $('#relais');
  box.hidden = !on; input.required = on;
  const target = $('#mr');
  if (!on || target.dataset.on) return;
  target.dataset.on = 1;
  const help = $('#relay-help');
  try {
    // Widget officiel Mondial Relay (il a besoin de jQuery).
    mrReady ??= script('https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js')
      .then(() => script('https://widget.mondialrelay.com/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js'));
    await mrReady;
    if (!target.isConnected) return;
    window.jQuery(target).MR_ParcelShopPicker({
      Brand: C.mondialRelay, Country: 'FR', PostCode: '10000', ColLivMod: '24R', NbResults: '7', Responsive: true, ShowResultsOnMap: true,
      OnParcelShopSelected(r) {
        const s = k => String(r[k] ?? '').trim();
        input.value = r.ID ? `${s('Nom')}, ${[s('Adresse1'), s('Adresse2')].filter(Boolean).join(' ')}, ${s('CP')} ${s('Ville')} (n° ${s('ID')})` : '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  } catch {
    mrReady = undefined;
    if (!target.isConnected) return;
    target.hidden = true;
    help.innerHTML = `La carte ne se charge pas ici. Trouve ton relais sur <a href="https://www.mondialrelay.fr/trouver-le-point-relais-le-plus-proche-de-chez-moi/">mondialrelay.fr</a> puis écris-le ci-dessous.`;
  }
}
function confirmPage() {
  const m = sent.message, amount = sent.total.toFixed(2);
  main.innerHTML = `<section class="page"><div class="done"><h1>Plus qu'une étape</h1>
    <p>Ta commande est prête mais pas encore envoyée. Envoie-nous ce récapitulatif pour la valider.</p><pre id="msg"></pre>
    <div class="actions">${channels.map(c => `<a class="btn" href="${esc(c.url(m))}" ${c.copy ? 'data-copy' : ''}>Envoyer sur ${c.nom}</a>`).join('')}
    <button type="button" class="btn alt" data-copy>Copier le récapitulatif</button></div>
    ${C.instagram ? '<p class="dim">Pour Instagram, le récapitulatif est copié : colle-le dans la conversation.</p>' : ''}
    ${channels.length ? '' : missing}
    ${C.paypal ? `<p><a class="btn alt" href="https://www.paypal.com/paypalme/${encodeURIComponent(C.paypal)}/${amount}EUR">Payer ${eur(sent.total)} avec PayPal</a></p>` : ''}
    <p><button type="button" class="link" id="finish">C'est envoyé, vider mon panier</button></p></div></section>`;
  $('#msg').textContent = m;
}

/* ── Navigation ── */
function route(first) {
  const h = location.hash.slice(1) || 'accueil', p = prod(h);
  if (h === 'contenu') return;
  const name = pages[h] || p ? h : 'accueil';
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  main.innerHTML = p ? product(p) : pages[name]();
  document.title = p ? `${p.nom} | Tekka Winter` : name === 'accueil' ? 'Tekka Winter' : `${name[0].toUpperCase() + name.slice(1)} | Tekka Winter`;
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === (p ? '#shop' : '#' + name) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (first !== true) { scrollTo(0, 0); main.focus({ preventScroll: true }) }
  relay();
}

/* ── Photos en grand ── */
let set = [], at = 0;
const show = i => { at = (i + set.length) % set.length; $('#viewer-img').src = set[at].src; $('#viewer-img').alt = set[at].alt };
$('#prev').onclick = () => show(at - 1);
$('#next').onclick = () => show(at + 1);
$('#viewer').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1) });

/* ── Événements ── */
$('#open-cart').onclick = () => $('#cart').showModal();
$('#skip').onclick = e => { e.preventDefault(); main.focus() };
document.addEventListener('click', e => {
  const t = e.target;
  if (t.matches('dialog')) { // clic sur le fond
    const r = t.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right) t.close();
  }
  if (t.closest('[data-close]')) t.closest('dialog').close();
  const q = t.closest('[data-q]');
  if (q) {
    const [i, d] = q.dataset.q.split(',').map(Number);
    if ((cart[i].qte += d) < 1) cart.splice(i, 1);
    drawCart();
    ($(`[data-q="${i},${d}"]`) ?? $('#cart [data-close]')).focus();
    if (location.hash === '#commande') { main.innerHTML = pages.commande(); relay() }
  }
  const v = t.closest('[data-view]');
  if (v) { const [k, i] = v.dataset.view.split(','); set = k === 'lookbook' ? C.lookbook : prod(k).photos; show(+i); $('#viewer').showModal() }
  const c = t.closest('[data-copy]');
  if (c) navigator.clipboard?.writeText(sent.message).then(() => { if (c.matches('button')) c.textContent = 'Copié' }, () => getSelection().selectAllChildren($('#msg')));
  if (t.id === 'finish') { cart = []; sent = null; drawCart(); location.hash = 'accueil' }
});
document.addEventListener('submit', e => {
  const f = e.target; e.preventDefault();
  if (f.id === 'add') {
    const id = f.dataset.id, taille = new FormData(f).get('taille'), l = cart.find(l => l.id === id && l.taille === taille);
    l ? l.qte++ : cart.push({ id, taille, qte: 1 });
    drawCart(); $('#cart').showModal();
  }
  if (f.id === 'order') {
    const ref = 'TW-' + Date.now().toString(36).slice(-6).toUpperCase(), m = mode();
    sent = { total: total(), message: [`Commande Tekka Winter ${ref}`, '',
      ...cart.map(l => `${l.qte} x ${prod(l.id).nom}, taille ${l.taille} : ${eur(l.qte * prod(l.id).prix)}`),
      `${m.nom} : ${liv(m)}`, `Total : ${eur(total())}`, '',
      `${draft.prenom} ${draft.nom}`, draft.mail, draft.tel, ...(m.relais ? [`Point Relais : ${draft.relais}`] : [])].join('\n') };
    confirmPage(); scrollTo(0, 0); main.focus({ preventScroll: true });
  }
});
document.addEventListener('input', e => {
  if (e.target.form?.id !== 'order' || !e.target.name || e.target.closest('#mr')) return;
  draft[e.target.name] = e.target.value; save('sessionStorage', 'tekka-commande', draft);
  if (e.target.name === 'livraison') { $('#totals').innerHTML = totals(); relay() }
});
// Entrée dans la recherche Mondial Relay ne doit pas valider la commande.
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#mr input')) e.preventDefault() });
addEventListener('hashchange', route);
drawCart(); route(true);
}
