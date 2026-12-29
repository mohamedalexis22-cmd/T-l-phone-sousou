{
const $ = s => document.querySelector(s), R = window.TEKKA, drawer = $('#cart');

/* ── Panier ── */
const post = async (url, data) => {
  const r = await fetch(url + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.description || j.message || 'Petit souci, réessaie.');
  return j;
};
const redraw = html => {
  const body = new DOMParser().parseFromString(html, 'text/html').querySelector('#cart-body');
  $('#cart-body').replaceWith(body);
  document.querySelectorAll('[data-count]').forEach(e => { e.textContent = body.dataset.items });
};
$('#open-cart').addEventListener('click', e => {
  if ($('#order')) return; // déjà sur la page panier
  e.preventDefault(); drawer.showModal();
});
$('#add')?.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('.btn'), err = f.querySelector('.error');
  btn.disabled = true; err.hidden = true;
  try {
    const d = new FormData(f), properties = {};
    for (const [k, v] of d) { const m = k.match(/^properties\[(.+)\]$/); if (m && v.trim()) properties[m[1]] = v.trim().toUpperCase() }
    const j = await post(R.add, { items: [{ id: Number(d.get('id')), quantity: 1, properties }], sections: 'cart-drawer' });
    redraw(j.sections['cart-drawer']); drawer.showModal();
  } catch (x) { err.textContent = x.message; err.hidden = false }
  btn.disabled = false;
});

/* ── Achat direct sur l'accueil ── */
document.addEventListener('submit', async e => {
  const f = e.target;
  if (!f.matches('.quick') || !e.submitter) return;
  e.preventDefault();
  const btn = e.submitter, err = f.querySelector('.error');
  btn.disabled = true; err.hidden = true;
  try {
    const j = await post(R.add, { items: [{ id: Number(btn.value), quantity: 1 }], sections: 'cart-drawer' });
    redraw(j.sections['cart-drawer']); drawer.showModal();
  } catch (x) { err.textContent = x.message; err.hidden = false }
  btn.disabled = false;
});

/* ── Photos en grand ── */
let set = [], at = 0;
const show = i => { at = (i + set.length) % set.length; const v = $('#viewer-img'); v.src = set[at].dataset.view; v.alt = set[at].dataset.alt };
$('#prev').onclick = () => show(at - 1);
$('#next').onclick = () => show(at + 1);
$('#viewer').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1) });

document.addEventListener('click', async e => {
  const t = e.target;
  if (t === drawer && e.clientX < drawer.getBoundingClientRect().left) drawer.close();
  if (t.closest('[data-close]')) t.closest('dialog').close();
  const v = t.closest('[data-view]');
  if (v?.dataset.view) { set = [...v.closest('[data-set]').querySelectorAll('[data-view]:not([data-view=""])')]; show(set.indexOf(v)); $('#viewer').showModal() }
  const q = t.closest('[data-line]');
  if (q) {
    e.preventDefault();
    try {
      const inDrawer = drawer.contains(q);
      if (!inDrawer) await saveChoice();
      const j = await post(R.change, { line: +q.dataset.line, quantity: +q.dataset.qty, sections: 'cart-drawer' });
      if (inDrawer) { redraw(j.sections['cart-drawer']); drawer.querySelector('[data-close]').focus() } else location.reload();
    } catch (x) { const p = (q.closest('dialog, form')).querySelector('[data-cart-error]'); p.textContent = x.message; p.hidden = false }
  }
});

/* ── Livraison et carte Mondial Relay (page panier) ── */
const order = $('#order');
function saveChoice() {
  const d = new FormData(order), a = { Livraison: d.get('attributes[Livraison]') || '' };
  a['Point Relais'] = $('[data-relay]').checked ? d.get('attributes[Point Relais]') : '';
  return post(R.update, { attributes: a });
}
const script = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s) });
let started;
async function relay() {
  const box = $('#relay'), input = $('#relais'), on = $('[data-relay]').checked;
  box.hidden = !on; input.required = on; input.disabled = !on;
  if (!on || started) return;
  started = true;
  try {
    await script('https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js');
    await script('https://widget.mondialrelay.com/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js');
    window.jQuery('#mr').MR_ParcelShopPicker({
      Brand: (box.dataset.brand || 'BDTEST').padEnd(8), Country: 'FR', PostCode: '10000', ColLivMod: '24R', NbResults: '7', Responsive: true, ShowResultsOnMap: true,
      OnParcelShopSelected(r) {
        const s = k => String(r[k] ?? '').trim();
        input.value = r.ID ? `${s('Nom')}, ${[s('Adresse1'), s('Adresse2')].filter(Boolean).join(' ')}, ${s('CP')} ${s('Ville')} (n° ${s('ID')})` : '';
        saveChoice().catch(() => {});
      }
    });
  } catch {
    $('#mr').hidden = true;
    $('#relay-help').textContent = 'La carte ne se charge pas. Trouve ton relais sur mondialrelay.fr puis écris-le ci-dessous.';
  }
}
if (order) {
  order.addEventListener('change', e => { if (!e.target.closest('#mr')) { relay(); saveChoice().catch(() => {}) } });
  order.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#mr input')) e.preventDefault() });
  relay();
}
}
