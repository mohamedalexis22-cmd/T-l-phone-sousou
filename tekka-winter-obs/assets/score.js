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

  // ---------- phase finale : quarts (1-8, 4-5, 2-7, 3-6) → demies → finale de secteur
  const KO = [
    { id: 'QF1', phase: 'Quart de finale', lab: 'Quart 1', a: { seed: 1 }, b: { seed: 8 } },
    { id: 'QF2', phase: 'Quart de finale', lab: 'Quart 2', a: { seed: 4 }, b: { seed: 5 } },
    { id: 'QF3', phase: 'Quart de finale', lab: 'Quart 3', a: { seed: 2 }, b: { seed: 7 } },
    { id: 'QF4', phase: 'Quart de finale', lab: 'Quart 4', a: { seed: 3 }, b: { seed: 6 } },
    { id: 'SF1', phase: 'Demi-finale', lab: 'Demie 1', a: { win: 'QF1' }, b: { win: 'QF2' } },
    { id: 'SF2', phase: 'Demi-finale', lab: 'Demie 2', a: { win: 'QF3' }, b: { win: 'QF4' } },
    { id: 'F', phase: 'Finale', lab: 'Finale', a: { win: 'SF1' }, b: { win: 'SF2' } },
  ];
  const winner = r => r.sa > r.sb ? r.a : r.sb > r.sa ? r.b : r.tab === 'a' ? r.a : r.tab === 'b' ? r.b : null;
  // affiches et horaires fixés dans config.js (villes.<ville>.phaseFinale), sinon calcul avec le classement
  function koConfig(ville) {
    const pf = (T.villes[ville] || {}).phaseFinale; if (!pf) return null;
    const ts = teams(ville), find = n => { const t = ts.find(x => x.nom.toLowerCase() === String(n || '').toLowerCase()); return t ? t.i : null };
    const q = (pf.quarts || []).map(m => ({ a: find(m.a), b: find(m.b), heure: m.heure || '' }));
    return { q, heure: { QF1: (q[0] || {}).heure, QF2: (q[1] || {}).heure, QF3: (q[2] || {}).heure, QF4: (q[3] || {}).heure, SF1: (pf.demies || [])[0], SF2: (pf.demies || [])[1], F: pf.finale } };
  }
  function bracket(ville, s = get()) {
    const rows = table(ville, s, false), ready = rows.some(r => r.J > 0 || r.pts), cfg = koConfig(ville);
    const res = (s.res[ville] || []).filter(r => r.slot);
    const L = s.live && s.live.ville === ville && s.live.slot ? s.live : null;
    const out = {};
    KO.forEach(k => {
      const qi = { QF1: 0, QF2: 1, QF3: 2, QF4: 3 }[k.id], fixed = cfg && qi !== undefined && cfg.q[qi];
      const side = x => x.seed ? (fixed ? (x === k.a ? fixed.a : fixed.b) : ready && rows[x.seed - 1] ? rows[x.seed - 1].t.i : null) : (out[x.win] ? out[x.win].w : null);
      const lab = x => x.seed ? (x.seed === 1 ? '1er' : x.seed + 'e') + ' de poule' : 'Vainqueur ' + KO.find(z => z.id === x.win).lab.toLowerCase();
      const r = res.filter(z => z.slot === k.id).pop() || null;
      const m = { ...k, ta: side(k.a), tb: side(k.b), la: lab(k.a), lb: lab(k.b), r, live: L && L.slot === k.id ? L : null, w: null, heure: cfg ? cfg.heure[k.id] || '' : '' };
      if (r) { m.ta = r.a; m.tb = r.b; m.w = winner(r) } else if (m.live) { m.ta = L.a; m.tb = L.b }
      out[k.id] = m;
    });
    return out;
  }
  // ---------- meilleurs buteurs (numéro de maillot noté à chaque but dans la régie)
  function scorers(ville, s = get()) {
    const m = {}, ts = teams(ville);
    const add = (t, num) => { if (num === null || num === undefined || num === '' || !ts[t]) return; const k = t + '-' + num; (m[k] = m[k] || { t, num: String(num), n: 0, team: ts[t], nom: playerName(s, ville, t, num) }).n++ };
    (s.res[ville] || []).forEach(r => (r.goals || []).forEach(g => add(g.t, g.num)));
    const L = s.live; if (L && L.ville === ville) (L.goals || []).forEach(g => add(g.side === 'a' ? L.a : L.b, g.num));
    return Object.values(m).sort((a, b) => b.n - a.n || a.team.nom.localeCompare(b.team.nom, 'fr') || a.num - b.num);
  }
  // ---------- prochains matchs : phase finale si on y est, sinon matchs du tirage pas encore joués
  function upcoming(s = get()) {
    const L = s.live || {}, ville = L.ville || s.ville || VILLES[0], ts = teams(ville);
    const isLive = (a, b) => L.ville === ville && ((L.a === a && L.b === b) || (L.a === b && L.b === a));
    if (L.phase && L.phase !== 'Poule') {
      const br = bracket(ville, s);
      return KO.map(k => br[k.id]).filter(m => !m.r && !m.live && m.ta !== null && m.tb !== null && !isLive(m.ta, m.tb)).map(m => ({ ville, a: m.ta, b: m.tb, lab: m.heure ? m.lab + ' · ' + m.heure : m.lab }));
    }
    const played = (a, b) => (s.res[ville] || []).some(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));
    const hr = (a, b) => { const m = (T.villes[ville].matchs || []).find(([x, y]) => (x === ts[a].nom && y === ts[b].nom) || (x === ts[b].nom && y === ts[a].nom)); return m && m[2] ? 'Poule · ' + m[2] : 'Poule' };
    return ((TK.load()[ville] || {}).matches || []).filter(([a, b]) => ts[a] && ts[b] && !played(a, b) && !isLive(a, b)).slice(0, 6).map(([a, b]) => ({ ville, a, b, lab: hr(a, b) }));
  }

  // ---------- compositions (saisies dans la régie : une ligne par joueur « numéro nom »)
  function roster(s, ville, t) {
    const txt = (((s.compo || {})[ville] || {})[t]) || '';
    return txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^#?(\d{1,2})\s*[-.:)]?\s*(.*)$/); return m ? { num: m[1], nom: m[2].trim() } : { num: '', nom: l } });
  }
  const playerName = (s, ville, t, num) => { if (num === null || num === undefined || num === '') return ''; const p = roster(s, ville, t).find(p => p.num === String(num)); return p ? p.nom : '' };
  // ---------- qualifié / éliminé (poule) : Q = sûr d'être dans le top 8, E = ne peut plus y entrer
  function status(ville, s = get()) {
    const rows = table(ville, s, false), K = T.matchsParEquipe || 4, q = T.qualifies || 8, out = {};
    if (!rows.some(r => r.J > 0)) return out;
    const max = r => r.pts + Math.max(0, K - r.J) * PV;
    rows.forEach(r => {
      const others = rows.filter(o => o !== r);
      if (others.filter(o => max(o) >= r.pts).length < q) out[r.t.i] = 'Q';
      else if (others.filter(o => o.pts > max(r)).length >= q) out[r.t.i] = 'E';
    });
    return out;
  }
  // durée d'une période selon la phase (config.js)
  function periode(phase) {
    const hp = T.horairesPoules || {}, hf = T.horairesFinales || {}, gf = T.dureeGrandeFinale || {};
    if (!phase || phase === 'Poule') return { n: 1, min: hp.match || 10 };
    if (phase === 'Grande finale') return { n: gf.periodes || 2, min: gf.miTemps || 20 };
    if (phase === 'Finale') return { n: hf.finalePeriodes || 2, min: hf.finaleMiTemps || 15 };
    return { n: hf.periodes || 2, min: hf.miTemps || 10 };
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
    // prochains matchs
    const up = upcoming(s);
    if (up.length) {
      out.push(`<span class="mq-it lab">Prochains matchs</span>`);
      up.forEach(m => { const ts = teams(m.ville); out.push(`<span class="mq-it res">${teamEmblem(ts[m.a], 34)}<b>${esc(abbr(ts[m.a]))}</b><em class="vs">VS</em><b>${esc(abbr(ts[m.b]))}</b>${teamEmblem(ts[m.b], 34)}<span class="mq-v">${esc(m.lab)}</span></span>`) });
    }
    // derniers résultats enregistrés (les plus récents d'abord)
    const lr = last(s, 8);
    if (lr.length) {
      out.push(`<span class="mq-it lab">Derniers résultats</span>`);
      lr.forEach(r => {
        const ts = teams(r.ville), A = ts[r.a], B = ts[r.b]; if (!A || !B) return;
        const wa = r.sa > r.sb ? ' w' : '', wb = r.sb > r.sa ? ' w' : '';
        out.push(`<span class="mq-it res">${teamEmblem(A, 34)}<b class="${wa}">${esc(abbr(A))}</b><em>${r.sa} – ${r.sb}</em><b class="${wb}">${esc(abbr(B))}</b>${teamEmblem(B, 34)}<span class="mq-v">${esc(T.villes[r.ville].nom)}${r.phase && r.phase !== 'Poule' ? ' · ' + esc(r.phase) : ''}${r.tab ? ' · tab' : ''}</span></span>`);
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

  // ---------- panneau qui tourne toutes les 15 s : classement, meilleurs buteurs, phase finale
  const BALL = '<svg viewBox="0 0 24 24" class="ball"><circle cx="12" cy="12" r="10" fill="#f5fbff"/><path d="M12 7l3.8 2.8-1.5 4.4H9.7L8.2 9.8z" fill="#06152c"/><path d="M12 2v5M15.8 9.8l5-1.6M14.3 14.2l3 4.2M9.7 14.2l-3 4.2M8.2 9.8l-5-1.6" stroke="#06152c" stroke-width="1.4"/></svg>';
  function panelTable(ville, s, prev) {
    const rows = table(ville, s), q = T.qualifies || 8;
    return `<div class="st-h"><span>Classement</span><b>${esc(T.villes[ville].nom)}</b><span class="st-live"><i></i>Temps réel</span></div>
      <div class="st-cols"><span>#</span><span></span><span>J</span><span>DIFF</span><span>PTS</span></div>
      ${rows.map((r, i) => { const was = prev[r.t.i], mv = was === undefined || was === i ? '' : was > i ? '<em class="up">▲</em>' : '<em class="dn">▼</em>';
        return `${i === q ? '<div class="st-q">Qualifiés pour les quarts</div>' : ''}<div class="st-r${i < q ? ' q' : ''}${r.live ? ' lv' : ''}" style="animation-delay:${(i * .03).toFixed(2)}s"><span class="st-n">${i + 1}</span><span class="st-t">${teamEmblem(r.t, 22)}<b>${esc(r.t.nom)}</b>${mv}${r.ret ? `<small>${r.ret * RETARD} pts</small>` : ''}</span><span>${r.J}</span><span>${sign(r.diff)}</span><span class="st-p">${r.pts}</span></div>` }).join('')}`;
  }
  function panelScorers(ville, s) {
    const list = scorers(ville, s).slice(0, 10);
    return `<div class="st-h"><span>Meilleurs</span><b>Buteurs</b><span class="st-live">${esc(T.villes[ville].nom)}</span></div>
      ${list.length ? list.map((x, i) => `<div class="st-r sc-r${i < 3 ? ' q' : ''}" style="animation-delay:${(i * .04).toFixed(2)}s"><span class="st-n">${i + 1}</span><span class="st-t">${teamEmblem(x.team, 22)}<b>${esc(abbr(x.team))}</b><span class="sc-num">N°${esc(x.num)}</span></span><span class="sc-g">${BALL}<b>${x.n}</b></span></div>`).join('')
        : '<div class="st-empty">Les buteurs apparaissent ici dès le premier but noté avec un numéro.</div>'}`;
  }
  function koRow(m, ts) {
    const A = ts[m.ta], B = ts[m.tb], r = m.r || m.live;
    const sa = r ? r.sa : '', sb = r ? r.sb : '';
    const nm = (t, l) => t ? `${teamEmblem(t, 20)}<b>${esc(abbr(t))}</b>` : `<i>${esc(l)}</i>`;
    const wa = m.w !== null && m.w === m.ta ? ' w' : '', wb = m.w !== null && m.w === m.tb ? ' w' : '';
    return `<div class="ko-r${m.live ? ' lv' : ''}"><span class="ko-t${wa}">${nm(A, m.la)}</span><span class="ko-s">${r ? `${sa} – ${sb}` : m.heure ? `<small class="ko-h">${esc(m.heure)}</small>` : 'VS'}</span><span class="ko-t r${wb}">${nm(B, m.lb)}</span>${m.r && m.r.tab ? '<small class="ko-tab">tab</small>' : ''}</div>`;
  }
  function panelBracket(ville, s) {
    const br = bracket(ville, s), ts = teams(ville);
    const grp = (lab, ids) => `<div class="ko-g">${lab}</div>` + ids.map(id => koRow(br[id], ts)).join('');
    return `<div class="st-h"><span>Phase</span><b>Finale</b><span class="st-live">${esc(T.villes[ville].nom)}</span></div>
      ${grp('Quarts de finale', ['QF1', 'QF2', 'QF3', 'QF4'])}${grp('Demi-finales', ['SF1', 'SF2'])}${grp('Finale', ['F'])}`;
  }
  function bindPanel(el, opts = {}) {
    const views = opts.views || ['table', 'scorers', 'bracket'];
    let i = 0, S = get(), prev = {}, lastKey = '';
    const draw = force => {
      const ville = opts.ville || (S.live && S.live.ville) || S.ville || VILLES[0], v = views[i % views.length];
      el.classList.toggle('off', S.table === false);
      const html = v === 'scorers' ? panelScorers(ville, S) : v === 'bracket' ? panelBracket(ville, S) : panelTable(ville, S, prev);
      const key = v + html; if (!force && key === lastKey) return; lastKey = key;
      el.dataset.view = v;
      el.innerHTML = html + `<div class="st-dots">${views.map((x, k) => `<i class="${k === i % views.length ? 'on' : ''}"></i>`).join('')}</div>`;
      if (v === 'table') prev = Object.fromEntries(table(ville, S).map((r, k) => [r.t.i, k]));
    };
    watch(s => { S = s; draw() });
    setInterval(() => { i++; draw(true) }, (opts.every || 15) * 1000);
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
      <div class="gx-team">${esc(t.nom)}${L.goal.num !== null && L.goal.num !== undefined && L.goal.num !== '' ? ` <span class="gx-num">N°${esc(L.goal.num)}${(n => n ? ' · ' + esc(n) : '')(playerName(get(), L.ville, side === 'a' ? L.a : L.b, L.goal.num))}</span>` : ''}</div><div class="gx-score">${esc(abbr(ts[L.a]))} <b>${L.sa} – ${L.sb}</b> ${esc(abbr(ts[L.b]))}</div></div></div>`;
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
      if (Date.now() - g.ts < 8000 && !stage.classList.contains('hf')) goalFX(stage, L);
    });
  }

  window.SC = { roster, playerName, status, periode, PV, koConfig, KO, bracket, winner, scorers, upcoming, bindPanel, panelBracket, panelScorers, koRow, BALL, KEY, get, put, edit, watch, elapsed, mmss, table, last, items, marquee, boardHTML, bindBoard, bindTable, goalFX, bindGoals, reseaux, ICONS, VILLES, RETARD, sign };
})();
