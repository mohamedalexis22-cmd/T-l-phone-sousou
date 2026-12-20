// Pièces communes des scènes de live (fond avec trous transparents, ticker, J-x)
(() => {
  const { T, Q, esc } = TK;

  // Fond DA avec des trous transparents (caméra, jeu, chat...). holes = [[x,y,w,h], ...]
  function bg(holes = [], opts = {}) {
    const m = holes.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#000"/>`).join('');
    const frames = holes.map(([x, y, w, h], i) => `<rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="${h + 6}" rx="6" fill="none" stroke="url(#fr)" stroke-width="2"/>`).join('');
    return `<svg class="lv-bg" viewBox="0 0 1920 1080"><defs>
      <radialGradient id="bgg" cx=".5" cy=".25" r=".9"><stop offset="0" stop-color="#1472c5"/><stop offset=".45" stop-color="#092b69"/><stop offset="1" stop-color="#020619"/></radialGradient>
      <linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a7eaff"/><stop offset=".45" stop-color="#dff4ff"/><stop offset="1" stop-color="#2188ff"/></linearGradient>
      <mask id="holes"><rect width="1920" height="1080" fill="#fff"/>${m}</mask></defs>
      ${opts.clear ? '' : '<rect width="1920" height="1080" fill="url(#bgg)" mask="url(#holes)"/>'}${opts.noFrames ? '' : frames}</svg>` + TK.frost('frame');
  }

  // arches fines sur les côtés (sans grain ni vignette, OK sur une caméra)
  function arches(h = 1080) { return TK.frost('frame'); }

  // prochain rendez-vous du tournoi : "J-11 · ROMILLY"
  function jx() {
    const now = new Date(); now.setHours(0, 0, 0, 0);
    for (const c of T.calendrier || []) {
      const d = new Date(c.date + 'T00:00:00'), n = Math.round((d - now) / 864e5);
      if (n >= 0) return { n, nom: c.nom, txt: n === 0 ? "C'EST AUJOURD'HUI" : `J\u2212${n}` };
    }
    return null;
  }
  function jxHTML() {
    const j = jx(); if (!j) return '';
    return `<div class="lv-jx"><span class="spaced">${esc(T.nom)} · ${esc(j.nom)}</span><b>${esc(j.txt)}</b></div>`;
  }

  // ticker : un message à la fois, change toutes les 8 s
  function ticker(el, list = T.messages) {
    if (window.SC && list === T.messages) return SC.marquee(el);   // scores + réseaux + messages qui défilent
    let i = 0;
    const show = () => {
      el.innerHTML = `<span class="lv-msg">${esc(list[i % list.length])}</span>`; i++;
    };
    show(); setInterval(show, (parseFloat(Q.get('msg')) || 8) * 1000);
  }

  // ---------- titre du live : réglé dans OBS (Interagir > touche T), partagé entre toutes les scènes
  const KEY = 'tekkaWinter.titre';
  const today = () => new Date().toDateString();
  const duJour = () => ((T.programme || {})[new Date().getDay()] || '');
  const titre = () => {
    if (Q.get('titre') !== null) return Q.get('titre');
    try { const m = JSON.parse(localStorage.getItem(KEY) || 'null'); if (m && m.jour === today()) return m.t } catch (e) {}
    return duJour();
  };
  const setTitre = v => { try { localStorage.setItem(KEY, JSON.stringify({ t: v, jour: today() })) } catch (e) {} };
  function bindTitre(render) {
    let last = null;
    const up = () => { const t = titre(); if (t !== last) { last = t; render(t) } };
    up(); setInterval(up, 800); addEventListener('storage', up);
    // petit panneau, invisible sur le live tant qu'il est fermé
    const css = document.createElement('style');
    css.textContent = `#lvp{position:fixed;right:20px;top:20px;z-index:99;width:420px;background:#06152c;border:1px solid #38639a;border-top:3px solid #a7eaff;padding:16px;font:15px var(--ui);color:#f5fbff;box-shadow:0 10px 40px #000}
      #lvp h4{font:600 13px var(--ui);letter-spacing:3px;color:#a7eaff;margin-bottom:10px}#lvp input{width:100%;padding:10px;font:16px var(--ui);background:#0b2148;color:#fff;border:1px solid #38639a}
      #lvp .row{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}#lvp button{padding:8px 10px;min-height:38px;background:#0b2148;color:#f5fbff;border:1px solid #38639a;cursor:pointer;font:14px var(--ui)}
      #lvp button.go{background:#a7eaff;color:#020619;border-color:#a7eaff;font-weight:600}#lvp small{display:block;margin-top:10px;color:#a7beda;font-size:12px}`;
    document.head.appendChild(css);
    const p = document.createElement('div'); p.id = 'lvp'; p.hidden = true;
    p.innerHTML = `<h4>THÈME DU LIVE · T = FERMER</h4><input id="lvi" placeholder="Ex : React du match PSG - OM">
      <div class="row"><button class="go" id="lvok">Afficher</button><button id="lvx">Pas de titre</button><button id="lvj">Programme du jour</button></div>
      <div class="row">${(T.titres || []).map((t, i) => `<button data-t="${esc(t)}">${i + 1}. ${esc(t)}</button>`).join('')}</div>
      <small>Le titre change sur toutes les scènes (Discussion, Jeu). Raccourcis : 1 à ${(T.titres || []).length} quand ce panneau est fermé.</small>`;
    document.body.appendChild(p);
    const inp = p.querySelector('#lvi');
    const apply = v => { setTitre(v); up(); };
    p.querySelector('#lvok').onclick = () => { apply(inp.value.trim()); p.hidden = true };
    p.querySelector('#lvj').onclick = () => { try { localStorage.removeItem(KEY) } catch (e) {} inp.value = titre(); up() };
    p.querySelector('#lvx').onclick = () => { apply(''); inp.value = ''; };
    p.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { inp.value = b.dataset.t; apply(b.dataset.t) });
    inp.onkeydown = e => { if (e.key === 'Enter') { apply(inp.value.trim()); p.hidden = true } e.stopPropagation() };
    addEventListener('keydown', e => {
      if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key.toLowerCase() === 't') { e.preventDefault(); p.hidden = !p.hidden; if (!p.hidden) { inp.value = titre(); inp.focus() } }
      else if (p.hidden && /^[1-9]$/.test(e.key) && T.titres && T.titres[+e.key - 1]) apply(T.titres[+e.key - 1]);
    });
  }

  window.LV = { bg, arches, jxHTML, ticker, titre, bindTitre };
})();
