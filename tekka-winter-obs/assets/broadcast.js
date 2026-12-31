// TEKKA WINTER · habillage « télé » inspiré des match graphics du skin FM Heffem (styles Poster, Grands écussons, Ligne).
// Tableau des scores avec couleurs des clubs, classement en direct, meilleurs buteurs, phase finale,
// bandeau de but (« 2e but du tournoi »), bandeau de carton, infériorité, tirs au but. Piloté par la régie.
(() => {
  const { T, esc, teams, teamEmblem, abbr } = TK;
  // couleurs des clubs (tirées des écussons, retouchées pour coller aux pays)
  const CLUB = { br: '#f0c419', ca: '#a3112e', cd: '#1875e1', cn: '#d89026', dz: '#0e7a3f', fr: '#0a3d8f', jp: '#be2d36', kr: '#c8102e', ma: '#d9252f', mx: '#0d7a3c', ng: '#5fa512', no: '#2d8fc7', pa: '#d50a1b', pt: '#a8132b', se: '#0a4aa8', tk: '#0b1430' };
  const club = t => (t && CLUB[t.code]) || '#1b3a7a';
  const lum = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255 };
  const onClub = t => lum(club(t)) > .6 ? '#0b1430' : '#fff';
  const nameCol = t => lum(club(t)) > .6 ? '#0b1430' : club(t);
  const LOOKS = ['poster', 'ecussons', 'ligne'];
  const lookOf = s => s.look === undefined ? 'poster' : s.look;
  const ord = n => n === 1 ? '1er' : n + 'e';

  function bind(stage) {
    const root = document.createElement('div'); root.className = 'hf-root'; stage.appendChild(root);
    root.innerHTML = '<div id="hfBoard"></div><div id="hfPanel" class="hf-panel"></div><div id="hfBan"></div><div id="hfSo"></div>';
    const $ = id => root.querySelector('#' + id);
    let S = SC.get(), look = null, boardKey = '', goalSeen = null, cardSeen = null, banT = 0, panelI = 0, panelForce = null, panelKey = '', prevRank = {}, soKey = '';

    // ---------- tableau des scores
    function board(force) {
      const L = S.live, ok = L && L.a !== null && L.b !== null && L.a !== L.b;
      const g = ok && L.goal && Date.now() - L.goal.ts < 4500 ? L.goal : null;
      const key = [look, ok && L.ville, ok && L.a, ok && L.b, ok && L.sa, ok && L.sb, ok && L.phase, g && g.id, S.chrono].join('|');
      if (!force && key === boardKey) return; boardKey = key;
      const box = $('hfBoard');
      if (!ok) { box.innerHTML = ''; return }
      const ts = teams(L.ville), A = ts[L.a], B = ts[L.b], v = T.villes[L.ville].nom;
      const nameA = g && g.side === 'a' ? '<span class="hf-goal">BUT !</span>' : esc(A.nom), nameB = g && g.side === 'b' ? '<span class="hf-goal">BUT !</span>' : esc(B.nom);
      const dimA = g && g.side === 'b' ? ' dim' : '', dimB = g && g.side === 'a' ? ' dim' : '';
      const tab = `<div class="hf-tab"><span>${esc(v)}</span><i></i><span>${esc((L.phase || 'Poule').toUpperCase())}</span><span class="hf-clk" id="hfClk"></span></div>`;
      const st = `--ca:${club(A)};--cb:${club(B)};--ta:${onClub(A)};--tb:${onClub(B)};--na:${nameCol(A)}`;
      if (look === 'ligne') {
        box.innerHTML = `<div class="hf-sb hf-line" style="${st}"><span class="hf-lg"><img src="assets/logo_winter.png" alt=""></span>          <span class="hf-n a${dimA}">${nameA}</span><span class="hf-s a${g && g.side === 'a' ? ' pop' : ''}">${L.sa}</span><span class="hf-s b${g && g.side === 'b' ? ' pop' : ''}">${L.sb}</span><span class="hf-n b${dimB}">${nameB}</span>
          <span class="hf-cr a">${teamEmblem(A, 34)}</span><span class="hf-cr b">${teamEmblem(B, 34)}</span></div>${tab}`;
      } else {
        const big = look === 'ecussons';
        box.innerHTML = `<div class="hf-sb ${big ? 'hf-big' : 'hf-poster'}" style="${st}">
          <div class="hf-p a"><span class="hf-cr">${teamEmblem(A, big ? 78 : 130)}</span><span class="hf-n${dimA}">${nameA}</span>${big ? '' : `<span class="hf-s${g && g.side === 'a' ? ' pop' : ''}">${L.sa}</span>`}</div>
          ${big ? `<div class="hf-mid"><span class="hf-s${g && g.side === 'a' ? ' pop' : ''}">${L.sa}</span><span class="hf-s${g && g.side === 'b' ? ' pop' : ''}">${L.sb}</span></div>` : ''}
          <div class="hf-p b">${big ? '' : `<span class="hf-s${g && g.side === 'b' ? ' pop' : ''}">${L.sb}</span>`}<span class="hf-n${dimB}">${nameB}</span><span class="hf-cr">${teamEmblem(B, big ? 78 : 130)}</span></div></div>${tab}`;
      }
      if (g) setTimeout(() => board(true), 4600 - (Date.now() - g.ts));
    }
    function tick() {
      const L = S.live, c = root.querySelector('#hfClk');
      if (c) { const on = S.chrono && L; c.style.display = on ? '' : 'none'; if (on) { const p = SC.periode(L.phase), left = p.min * 60000 - SC.elapsed(L); c.textContent = (p.n > 1 ? `P${L.per || 1} · ` : '') + SC.mmss(Math.max(0, left)); c.classList.toggle('last', left <= 60000) } }
      root.querySelectorAll('.hf-red').forEach(e => e.remove());
      if (L && L.a !== null) (['a', 'b']).forEach(k => { const r = (L.reds || []).filter(x => x.side === k && x.until > Date.now()).sort((x, y) => x.until - y.until)[0];
        if (r) { const el = document.createElement('div'); el.className = 'hf-red ' + k; el.innerHTML = `<i></i>À 4 · ${SC.mmss(r.until - Date.now())}`; $('hfBoard').appendChild(el) } });
    }
    setInterval(tick, 250);

    // ---------- panneau : classement en direct / meilleurs buteurs / phase finale
    function panel(force) {
      const ville = (S.live && S.live.ville) || S.ville || SC.VILLES[0], ts = teams(ville);
      const views = ['table', 'scorers', 'bracket'];
      const v = panelForce && Date.now() < panelForce.until ? panelForce.v : views[panelI % views.length];
      const L = S.live || {};
      let html = '';
      if (v === 'table') {
        const rows = SC.table(ville, S), q = T.qualifies || 8;
        html = `<div class="hf-ph2"><img src="assets/logo_winter.png" alt=""><b>Classement en direct</b><small>${esc(T.villes[ville].nom)}</small></div>` + rows.map((r, i) => {
          const was = prevRank[r.t.i], mv = was === undefined || was === i ? '' : was > i ? '<em class="up">▲</em>' : '<em class="dn">▼</em>';
          const me = r.live, col = club(r.t);
          return `${i === q ? '<div class="hf-q">Qualifiés pour les quarts</div>' : ''}<div class="hf-r${me ? ' me' : ''}${i < q ? ' in' : ''}" style="--c:${col};--tc:${onClub(r.t)};--na:${nameCol(r.t)}"><span class="i">${i + 1}${mv}</span>${me ? `<span class="cr">${teamEmblem(r.t, 46)}</span>` : `<span class="c">${teamEmblem(r.t, 22)}</span>`}<span class="nm">${esc(r.t.nom)}</span><span class="p">${r.pts}<small>pts</small></span></div>` }).join('');
        prevRank = Object.fromEntries(rows.map((r, i) => [r.t.i, i]));
      } else if (v === 'scorers') {
        const list = SC.scorers(ville, S).slice(0, 6), g = L.goal && Date.now() - L.goal.ts < 15000 ? L.goal : null, gt = g ? (g.side === 'a' ? L.a : L.b) : null;
        html = `<div class="hf-ph2"><img src="assets/logo_winter.png" alt=""><b>Meilleurs buteurs</b><small>${esc(T.villes[ville].nom)}</small></div>` + (list.length ? list.map((x, i) => {
          const fresh = g && x.t === gt && String(x.num) === String(g.num);
          return `<div class="hf-r${i === 0 ? ' lead' : ''}${fresh && i ? ' fresh' : ''}" style="--c:${club(x.team)};--tc:${onClub(x.team)}"><span class="i">${i + 1}</span>${i === 0 ? `<span class="cr">${teamEmblem(x.team, 46)}</span>` : `<span class="c">${teamEmblem(x.team, 22)}</span>`}<span class="nm">N°${esc(x.num)}${x.nom ? ' ' + esc(x.nom) : ' · ' + esc(abbr(x.team))}</span>${fresh ? '<span class="plus">+1</span>' : ''}<span class="p">${x.n}</span></div>` }).join('')
          : '<div class="hf-empty">Les buteurs s’affichent dès le premier but noté avec un numéro.</div>');
      } else {
        const br = SC.bracket(ville, S);
        const row = id => { const m = br[id], A = ts[m.ta], B = ts[m.tb], r = m.r || m.live;
          const nm = (t, l, w) => `<span class="kt${w ? ' w' : ''}">${t ? `${teamEmblem(t, 20)}${esc(abbr(t))}` : `<i>${esc(l)}</i>`}</span>`;
          return `<div class="hf-ko${m.live ? ' live' : ''}"><span class="kl">${esc(m.lab)}</span>${nm(A, m.la, m.w !== null && m.w === m.ta)}<span class="ks">${r ? `${r.sa}-${r.sb}` : (m.heure ? esc(m.heure) : 'vs')}</span>${nm(B, m.lb, m.w !== null && m.w === m.tb)}</div>` };
        html = `<div class="hf-ph2"><img src="assets/logo_winter.png" alt=""><b>Phase finale</b><small>${esc(T.villes[ville].nom)}</small></div>${['QF1', 'QF2', 'QF3', 'QF4', 'SF1', 'SF2', 'F'].map(row).join('')}`;
      }
      const key = v + html; if (!force && key === panelKey) return; panelKey = key;
      const el = $('hfPanel'); el.classList.toggle('off', S.table === false);
      el.innerHTML = `<div class="hf-pin">${html}</div>`;
    }
    setInterval(() => { panelI++; panel(true) }, 15000);

    // ---------- bandeaux du bas : but, carton
    function banner(html, ms) { $('hfBan').innerHTML = html; clearTimeout(banT); banT = setTimeout(() => { const b = $('hfBan').firstChild; if (b) { b.classList.add('out'); setTimeout(() => { if ($('hfBan').firstChild === b) $('hfBan').innerHTML = '' }, 500) } }, ms) }
    function events() {
      const L = S.live; if (!L) return;
      const g = L.goal;
      if (g) { if (goalSeen === null) goalSeen = Date.now() - g.ts > 4000 ? g.id : null;
        if (g.id !== goalSeen && Date.now() - g.ts < 8000) { goalSeen = g.id;
          const ts = teams(L.ville), t = ts[g.side === 'a' ? L.a : L.b], nom = SC.playerName(S, L.ville, t.i, g.num);
          const tot = g.num ? (SC.scorers(L.ville, S).find(x => x.t === t.i && String(x.num) === String(g.num)) || {}).n : 0;
          banner(`<div class="hf-ban goal" style="--c:${club(t)};--tc:${onClub(t)};--na:${nameCol(t)}"><span class="cr">${teamEmblem(t, 96)}</span><span class="w">${g.num ? `<b>${esc(g.num)}</b> ${esc(nom || t.nom)}` : `But · ${esc(t.nom)}`}</span><span class="d">${tot ? `${ord(tot)} but du tournoi` : `${esc(abbr(ts[L.a]))} ${L.sa} – ${L.sb} ${esc(abbr(ts[L.b]))}`}</span></div>`, 7000);
          panelForce = { v: g.num ? 'scorers' : 'table', until: Date.now() + 15000 }; panel(true) } }
      else if (goalSeen === null) goalSeen = '';
      const c = L.card;
      if (c) { if (cardSeen === null) cardSeen = Date.now() - c.ts > 4000 ? c.id : null;
        if (c.id !== cardSeen && Date.now() - c.ts < 8000) { cardSeen = c.id;
          const ts = teams(L.ville), t = ts[c.side === 'a' ? L.a : L.b], nom = SC.playerName(S, L.ville, t.i, c.num);
          banner(`<div class="hf-ban card ${c.color}"><span class="k"><img src="assets/logo_winter.png" alt=""><b>Carton</b></span><span class="dc"><small>Décision · ${esc(t.nom)}</small><b><i></i>${c.color === 'rouge' ? 'Carton rouge' : 'Carton jaune'}${c.num ? ` · N°${esc(c.num)}${nom ? ' ' + esc(nom) : ''}` : ''}</b>${c.color === 'rouge' ? '<em>À 4 pendant 2 min</em>' : ''}</span></div>`, 6500) } }
      else if (cardSeen === null) cardSeen = '';
    }
    // ---------- tirs au but
    function shootout() {
      const L = S.live, so = L && L.so && L.so.on && L.a !== null ? L.so : null, key = JSON.stringify(so ? [so, L.a, L.b] : null);
      if (key === soKey) return; soKey = key;
      if (!so) { $('hfSo').innerHTML = ''; return }
      const ts = teams(L.ville), n = Math.max(3, so.a.length, so.b.length);
      const row = (k, t) => `<div class="hf-sor ${k}" style="--c:${club(t)};--tc:${onClub(t)}"><span class="cr">${teamEmblem(t, 40)}</span><b>${esc(t.nom)}</b><span class="dots">${Array.from({ length: n }, (_, i) => `<i class="${so[k][i] === 1 ? 'ok' : so[k][i] === 0 ? 'ko' : ''}"></i>`).join('')}</span><span class="s">${so[k].filter(Boolean).length}</span></div>`;
      $('hfSo').innerHTML = `<div class="hf-so"><div class="h">Tirs au but${n > 3 ? ' · mort subite' : ''}</div>${row('a', ts[L.a])}${row('b', ts[L.b])}</div>`;
    }
    function apply(s) {
      S = s; const lk = LOOKS.includes(lookOf(s)) ? lookOf(s) : null;
      if (lk !== look) { look = lk; stage.classList.toggle('hf', !!look); LOOKS.forEach(x => stage.classList.toggle('hf-' + x, look === x)); boardKey = ''; panelKey = ''; soKey = '' }
      if (!look) { $('hfBoard').innerHTML = ''; $('hfPanel').innerHTML = ''; $('hfSo').innerHTML = ''; return }
      board(); panel(); events(); shootout(); tick();
    }
    SC.watch(apply);
  }
  window.SCB = { bind, CLUB, club, LOOKS, lookOf };
})();
