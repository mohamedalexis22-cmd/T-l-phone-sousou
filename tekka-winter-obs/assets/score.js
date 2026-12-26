// TEKKA WINTER · scores en direct, classement, bandeau défilant et animation de but.
// Tout est partagé entre les sources navigateur (localStorage), comme le tirage.
(() => {
  const { T, esc, teams, teamEmblem, abbr } = TK;
  const KEY = 'tekkaWinter.scores';
  const VILLES = Object.keys(T.villes);
  const R = T.reglement || {};
  const pts = name => { const b = (R.bareme || []).find(x => x.resultat.toLowerCase().startsWith(name)); return b ? b.points : { v: 3, m: 1, d: 0 }[name[0]] };
  const PV = pts('victoire'), PN = pts('match nul'), PD = pts('défaite');
  const RETARD = (R.retard && R.retard.points) || -2;

  // ---------- état partagé
  const blank = () => ({ live: null, res: Object.fromEntries(VILLES.map(v => [v, []])), pen: Object.fromEntries(VILLES.map(v => [v, {}])), adj: Object.fromEntries(VILLES.map(v => [v, {}])), table: true, t: 0 });
  function get() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null'), b = blank();
      if (!s) return b;
      return { ...b, ...s, res: { ...b.res, ...(s.res || {}) }, pen: { ...b.pen, ...(s.pen || {}) }, adj: { ...b.adj, ...(s.adj || {}) } };
    } catch (e) { return blank() }
  }
  function put(s) { s.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) { } }
  function edit(fn) { const s = get(); fn(s); put(s); return s }
  function watch(cb) {
    let last = null;
    const tick = () => { let raw = ''; try { raw = localStorage.getItem(KEY) || '' } catch (e) { } if (raw !== last) { last = raw; cb(get()) } };
    addEventListener('storage', tick); setInterval(tick, 300); tick();
  }

  // ---------- chrono du match en cours
  const elapsed = L => L ? (L.acc || 0) + (L.run ? Date.now() - L.t0 : 0) : 0;
  const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') };

  // ---------- classement (barème et pénalités de retard lus dans config.js)
  function table(ville, s = get(), withLive = true) {
    const rows = teams(ville).map(t => ({ t, J: 0, G: 0, N: 0, P: 0, BP: 0, BC: 0, ret: 0, live: false }));
    const add = (r, live) => {
      const A = rows[r.a], B = rows[r.b]; if (!A || !B) return;
      A.J++; B.J++; A.BP += r.sa; A.BC += r.sb; B.BP += r.sb; B.BC += r.sa;
      if (r.sa > r.sb) { A.G++; B.P++ } else if (r.sa < r.sb) { B.G++; A.P++ } else { A.N++; B.N++ }
      if (live) A.live = B.live = true;
    };
    const poule = r => !r.phase || r.phase === 'Poule';
    (s.res[ville] || []).filter(poule).forEach(r => add(r, false));
    const L = s.live;
    if (withLive && L && L.ville === ville && poule(L) && L.a !== null && L.b !== null && L.a !== L.b) add(L, true);
    Object.entries(s.pen[ville] || {}).forEach(([i, n]) => { if (rows[i]) rows[i].ret += n });
    // corrections faites à la main dans la régie (classement modifiable)
    Object.entries((s.adj || {})[ville] || {}).forEach(([i, a]) => { const r = rows[i]; if (!r) return; ['J', 'G', 'N', 'P', 'BP', 'BC'].forEach(k => r[k] += a[k] || 0); r.adjPts = a.pts || 0; r.adj = Object.values(a).some(x => x) });
    rows.forEach(r => { r.diff = r.BP - r.BC; r.pts = r.G * PV + r.N * PN + r.P * PD + r.ret * RETARD + (r.adjPts || 0) });
    rows.sort((x, y) => y.pts - x.pts || y.diff - x.diff || y.BP - x.BP || x.t.nom.localeCompare(y.t.nom, 'fr'));
    return rows;
  }
  const sign = n => n > 0 ? '+' + n : String(n);

  // ---------- derniers résultats (les deux villes, du plus récent au plus ancien)
  function last(s = get(), n = 10) {
    return VILLES.flatMap(v => (s.res[v] || []).map(r => ({ ...r, ville: v }))).sort((x, y) => y.ts - x.ts).slice(0, n);
  }

  // ---------- réseaux sociaux (config.js > reseaux)
  const ICONS = {
    instagram: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M14.5 3h3c.3 2.2 1.7 3.6 3.9 3.8v3.1c-1.5 0-2.8-.4-3.9-1.2v6.4c0 3.4-2.6 5.9-5.9 5.9S5.7 18.5 5.7 15.1c0-3.3 2.8-5.9 6.2-5.7v3.2c-1.5-.3-3 .8-3 2.5 0 1.4 1.2 2.6 2.7 2.6s2.9-1.1 2.9-2.9z"/></svg>',
    twitch: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M4.3 2 3 5.4V19h4.6v3h2.6l3-3h3.7l5.1-5.1V2zm16 11-3 3h-4.6l-3 3v-3H5.9V3.8h14.4zM17 7h-1.8v5.2H17zm-4.9 0h-1.8v5.2h1.8z"/></svg>',
    site: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  };
  const reseaux = () => T.reseaux || [
    { type: 'instagram', nom: 'Instagram', compte: T.insta },
    { type: 'twitch', nom: 'Twitch', compte: T.twitch },
    { type: 'site', nom: 'Site', compte: T.site },
  ];

  // ---------- bandeau du bas qui défile en continu : scores + réseaux + messages
  function items(s = get()) {
    const out = [], sep = '<i class="mq-sep"></i>';
    const L = s.live;
    if (L && L.a !== null && L.b !== null && L.a !== L.b) {
      const ts = teams(L.ville);
      out.push(`<span class="mq-it now"><span class="mq-k"><i></i>En cours</span>${teamEmblem(ts[L.a], 34)}<b>${esc(abbr(ts[L.a]))}</b><em>${L.sa} – ${L.sb}</em><b>${esc(abbr(ts[L.b]))}</b>${teamEmblem(ts[L.b], 34)}<span class="mq-v">${esc(T.villes[L.ville].nom)}</span></span>`);
    }
    // derniers résultats enregistrés (les plus récents d'abord)
    const lr = last(s, 8);
    if (lr.length) {
      out.push(`<span class="mq-it lab">Derniers résultats</span>`);
      lr.forEach(r => {
        const ts = teams(r.ville), A = ts[r.a], B = ts[r.b]; if (!A || !B) return;
        const wa = r.sa > r.sb ? ' w' : '', wb = r.sb > r.sa ? ' w' : '';
        out.push(`<span class="mq-it res">${teamEmblem(A, 34)}<b class="${wa}">${esc(abbr(A))}</b><em>${r.sa} – ${r.sb}</em><b class="${wb}">${esc(abbr(B))}</b>${teamEmblem(B, 34)}<span class="mq-v">${esc(T.villes[r.ville].nom)}${r.phase && r.phase !== 'Poule' ? ' · ' + esc(r.phase) : ''}</span></span>`);
      });
    }
    reseaux().forEach(r => out.push(`<span class="mq-it soc ${esc(r.type)}"><span class="mq-ic">${ICONS[r.type] || ICONS.site}</span><span class="mq-v">${esc(r.nom)}</span><b>${esc(r.compte)}</b></span>`));
    return out.join(sep) + sep;
  }
  function marquee(el, speed = 95) {
    el.classList.add('mq');
    el.innerHTML = '<div class="mq-track"><div class="mq-run"></div><div class="mq-run" aria-hidden="true"></div></div>';
    const tr = el.firstChild;
    let cur = null, next = null;
    const apply = html => {
      cur = html; tr.children[0].innerHTML = html;
      const one = tr.children[0].offsetWidth || 1, n = Math.max(1, Math.ceil((el.offsetWidth || 1500) / one));
      const full = html.repeat(n); tr.children[0].innerHTML = full; tr.children[1].innerHTML = full;
      requestAnimationFrame(() => { const w = tr.children[0].offsetWidth || 2000; tr.style.animationDuration = (w / speed) + 's' });
    };
    tr.addEventListener('animationiteration', () => { if (next && next !== cur) apply(next) });
    watch(s => { const h = items(s); if (cur === null) apply(h); else next = h });
  }

  // ---------- tableau des scores (haut, centre, logo Tekka au milieu)
  const FLAKE = '<svg viewBox="-12 -12 24 24"><g stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"><path d="M0-11V11M-9.5-5.5 9.5 5.5M-9.5 5.5 9.5-5.5M-3-8.5 0-5.5 3-8.5M-3 8.5 0 5.5 3 8.5M-8.8-1.5-5.6-3.2-6.1-6.7M8.8 1.5 5.6 3.2 6.1 6.7M-8.8 1.5-5.6 3.2-6.1 6.7M8.8-1.5 5.6-3.2 6.1-6.7"/></g></svg>';
  function boardHTML() {
    return `<div class="sb" id="sb"><i class="sb-flk l">${FLAKE}</i><i class="sb-flk r">${FLAKE}</i><i class="sb-flk s l">${FLAKE}</i><i class="sb-flk s r">${FLAKE}</i><div class="sb-side a"><span class="sb-cr" id="sbca"></span><span class="sb-nm"><b id="sbna">—</b><small id="sbfa"></small></span><span class="sb-sc" id="sbsa">0</span></div>
      <div class="sb-mid"><img src="assets/logo_winter.png" alt="Tekka Winter"></div>
      <div class="sb-side b"><span class="sb-sc" id="sbsb">0</span><span class="sb-nm"><b id="sbnb">—</b><small id="sbfb"></small></span><span class="sb-cr" id="sbcb"></span></div>
      <div class="sb-sub"><span id="sbv">TEKKA WINTER</span><span class="sb-dot"></span><span id="sbp">POULE</span></div></div>`;
  }
  function bindBoard(root) {
    const $ = id => root.querySelector('#' + id);
    let key = '', prev = { sa: null, sb: null };
    const pop = id => { const e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop') };
    function draw(s) {
      const L = s.live, sb = $('sb');
      const ok = L && L.a !== null && L.b !== null && L.a !== L.b;
      sb.classList.toggle('off', !ok);
      if (!ok) { prev = { sa: null, sb: null }; return }
      const ts = teams(L.ville), A = ts[L.a], B = ts[L.b];
      const k = L.ville + L.a + '-' + L.b;
      if (k !== key) {
        key = k;
        $('sbca').innerHTML = teamEmblem(A, 48); $('sbcb').innerHTML = teamEmblem(B, 48);
        $('sbna').textContent = abbr(A); $('sbnb').textContent = abbr(B);
        $('sbfa').textContent = A.nom; $('sbfb').textContent = B.nom;
        sb.style.setProperty('--vc', T.villes[L.ville].couleur || '#a7eaff');
        prev = { sa: L.sa, sb: L.sb };
      }
      $('sbv').textContent = T.villes[L.ville].nom;
      $('sbp').textContent = (L.phase || 'Poule').toUpperCase();
      $('sbsa').textContent = L.sa; $('sbsb').textContent = L.sb;
      if (prev.sa !== null && L.sa !== prev.sa) pop('sbsa');
      if (prev.sb !== null && L.sb !== prev.sb) pop('sbsb');
      prev = { sa: L.sa, sb: L.sb };
    }
    let S = get();
    watch(s => { S = s; draw(s) });
  }

  // ---------- classement compact (sur l'overlay du match)
  function bindTable(el, opts = {}) {
    let prevOrder = {};
    function draw(s) {
      const ville = opts.ville || (s.live && s.live.ville) || s.ville || VILLES[0];
      const rows = table(ville, s);
      const q = T.qualifies || 8;
      el.classList.toggle('off', opts.toggle !== false && s.table === false);
      el.innerHTML = `<div class="st-h"><span>Classement</span><b>${esc(T.villes[ville].nom)}</b><span class="st-live"><i></i>Temps réel</span></div>
        <div class="st-cols"><span>#</span><span></span><span>J</span><span>DIFF</span><span>PTS</span></div>
        ${rows.map((r, i) => {
          const was = prevOrder[r.t.i], mv = was === undefined || was === i ? '' : was > i ? '<em class="up">▲</em>' : '<em class="dn">▼</em>';
          return `${i === q ? '<div class="st-q">Qualifiés pour les quarts</div>' : ''}<div class="st-r${i < q ? ' q' : ''}${r.live ? ' lv' : ''}" style="animation-delay:${(i * .03).toFixed(2)}s">
          <span class="st-n">${i + 1}</span><span class="st-t">${teamEmblem(r.t, 22)}<b>${esc(r.t.nom)}</b>${mv}${r.ret ? `<small>${r.ret * RETARD} pts</small>` : ''}</span><span>${r.J}</span><span>${sign(r.diff)}</span><span class="st-p">${r.pts}</span></div>`;
        }).join('')}`;
      prevOrder = Object.fromEntries(rows.map((r, i) => [r.t.i, i]));
    }
    watch(draw);
  }

  // ---------- animation de but (sur toutes les sources qui l'activent)
  function goalFX(stage, L) {
    const ts = teams(L.ville), side = L.goal.side, t = ts[side === 'a' ? L.a : L.b];
    const col = T.villes[L.ville].couleur || '#a7eaff';
    const fx = document.createElement('div'); fx.className = 'gx'; fx.style.setProperty('--vc', col);
    let shards = '';
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2, d = 260 + Math.random() * 620, s = 6 + Math.random() * 16;
      shards += `<i style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d * .62}px;--r:${Math.random() * 360}deg;width:${s}px;height:${s * 2.2}px;animation-delay:${(.18 + Math.random() * .25).toFixed(2)}s"></i>`;
    }
    fx.innerHTML = `<div class="gx-flash"></div><div class="gx-band"></div><div class="gx-shards">${shards}</div>
      <div class="gx-main"><div class="gx-cr">${teamEmblem(t, 190)}</div><div class="gx-txt"><div class="gx-but">BUT<span>!</span></div>
      <div class="gx-team">${esc(t.nom)}</div><div class="gx-score">${esc(abbr(ts[L.a]))} <b>${L.sa} – ${L.sb}</b> ${esc(abbr(ts[L.b]))}</div></div></div>`;
    stage.appendChild(fx);
    setTimeout(() => fx.classList.add('out'), 4300);
    setTimeout(() => fx.remove(), 5000);
  }
  function bindGoals(stage) {
    let seen = null;
    watch(s => {
      const L = s.live, g = L && L.goal;
      if (!g) return;
      if (seen === null) { seen = g.id; if (Date.now() - g.ts > 4000) return }
      else if (g.id === seen) return;
      seen = g.id;
      if (Date.now() - g.ts < 8000) goalFX(stage, L);
    });
  }

  window.SC = { KEY, get, put, edit, watch, elapsed, mmss, table, last, items, marquee, boardHTML, bindBoard, bindTable, goalFX, bindGoals, reseaux, ICONS, VILLES, RETARD, sign };
})();
