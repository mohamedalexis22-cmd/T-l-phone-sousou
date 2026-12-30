// TEKKA WINTER · habillage du match en direct : fiche d'avant-match (compos), cartons et infériorité,
// tirs au but, chrono, écran de fin, homme du match, alertes qualifié / éliminé, pronostic du chat, rappel des réseaux.
// Tout est piloté depuis regie.html (état partagé SC).
(() => {
  const { T, esc, teams, teamEmblem, abbr } = TK;
  const DUR = { fiche: 35000, fin: 25000, mvp: 12000, reseaux: 12000 };
  const CARD = c => `<span class="cd-ic ${c}"></span>`;
  const ord = n => n === 1 ? '1er' : n + 'e';

  function bindEvents(stage) {
    const layer = document.createElement('div'); layer.className = 'ev-layer'; stage.appendChild(layer);
    layer.innerHTML = '<div id="evOv"></div><div id="evCard"></div><div id="evSo"></div><div id="evAl"></div><div id="evProno"></div>';
    const $ = id => layer.querySelector('#' + id);
    let S = SC.get(), seenCard = null, ovKey = '', soKey = '', alKey = '', prKey = '';

    // ---------- chrono et infériorité numérique dans le tableau des scores
    const sub = stage.querySelector('.sb-sub');
    if (sub) { const c = document.createElement('span'); c.className = 'sb-clk'; c.id = 'sbclk'; sub.appendChild(c) }
    const sbEl = stage.querySelector('.sb');
    const sides = ['a', 'b'].map(k => { if (!sbEl) return null; const r = document.createElement('span'); r.className = 'sb-red ' + k; r.style.display = 'none'; sbEl.appendChild(r); return r });
    function tick() {
      const L = S.live, c = stage.querySelector('#sbclk');
      if (c) {
        const on = S.chrono && L && L.a !== null && L.b !== null;
        c.style.display = on ? '' : 'none';
        if (on) {
          const p = SC.periode(L.phase), left = p.min * 60000 - SC.elapsed(L);
          c.textContent = (p.n > 1 ? `P${L.per || 1} · ` : '') + SC.mmss(Math.max(0, left));
          c.classList.toggle('run', !!L.run); c.classList.toggle('last', left <= 60000);
        }
      }
      ['a', 'b'].forEach((k, n) => {
        const el = sides[n]; if (!el) return;
        const r = L && (L.reds || []).filter(x => x.side === k && x.until > Date.now()).sort((x, y) => x.until - y.until)[0];
        el.style.display = r ? '' : 'none';
        if (r) el.innerHTML = `${CARD('rouge')}À 4 · ${SC.mmss(r.until - Date.now())}`;
      });
    }
    setInterval(tick, 250);

    // ---------- carton (bandeau qui glisse sous le tableau des scores)
    function card(L) {
      const c = L && L.card; if (!c) return;
      if (seenCard === null) { seenCard = c.id; if (Date.now() - c.ts > 4000) return } else if (c.id === seenCard) return;
      seenCard = c.id; if (Date.now() - c.ts > 8000) return;
      const ts = teams(L.ville), t = ts[c.side === 'a' ? L.a : L.b]; if (!t) return;
      const nom = SC.playerName(S, L.ville, t.i, c.num);
      $('evCard').innerHTML = `<div class="cd ${c.color}">${CARD(c.color)}<span class="cd-k">Carton ${c.color}</span>${teamEmblem(t, 34)}<b>${esc(abbr(t))}</b>${c.num ? `<span class="cd-num">N°${esc(c.num)}</span>` : ''}${nom ? `<span class="cd-nm">${esc(nom)}</span>` : ''}${c.color === 'rouge' ? '<span class="cd-x">À 4 pendant 2 min</span>' : ''}</div>`;
      clearTimeout(card.t); card.t = setTimeout(() => { $('evCard').innerHTML = '' }, 6500);
    }

    // ---------- tirs au but en direct
    function shootout(L) {
      const so = L && L.so && L.so.on && L.a !== null && L.b !== null ? L.so : null;
      const key = JSON.stringify(so ? [so, L.a, L.b] : null); if (key === soKey) return; soKey = key;
      if (!so) { $('evSo').innerHTML = ''; return }
      const ts = teams(L.ville), n = Math.max(3, so.a.length, so.b.length);
      const row = (k, t) => { const arr = so[k], goals = arr.filter(Boolean).length;
        return `<div class="so-r">${teamEmblem(t, 34)}<b>${esc(abbr(t))}</b><span class="so-dots">${Array.from({ length: n }, (_, i) => `<i class="${arr[i] === 1 ? 'ok' : arr[i] === 0 ? 'ko' : ''}"></i>`).join('')}</span><span class="so-s">${goals}</span></div>` };
      $('evSo').innerHTML = `<div class="so"><div class="so-h">Tirs au but${n > 3 ? ' · mort subite' : ''}</div>${row('a', ts[L.a])}${row('b', ts[L.b])}</div>`;
    }

    // ---------- grands écrans : avant-match, fin, homme du match, réseaux
    function teamCol(v, t, rows, st, s) {
      const k = rows.findIndex(r => r.t.i === t.i), r = rows[k];
      const sc = SC.scorers(v, s).filter(x => x.t === t.i).slice(0, 3);
      const ro = SC.roster(s, v, t.i), tit = ro.slice(0, 5), rem = ro.slice(5);
      return `<div class="fc">${teamEmblem(t, 120)}<div class="fc-n">${esc(t.nom)}</div>
        ${r && r.J ? `<div class="fc-st"><b>${ord(k + 1)}</b> · ${r.pts} pts · ${r.G}V ${r.N}N ${r.P}D · ${SC.sign(r.diff)}</div>` : `<div class="fc-st">${esc(T.villes[v].nom)}</div>`}
        ${ro.length ? `<div class="fc-k">Composition</div><div class="fc-c">${tit.map(p => `<div><span>${p.num ? esc(p.num) : '·'}</span>${esc(p.nom)}</div>`).join('')}</div>${rem.length ? `<div class="fc-rem">Remplaçants : ${rem.map(p => (p.num ? esc(p.num) + ' ' : '') + esc(p.nom)).join(' · ')}</div>` : ''}` : ''}
        ${sc.length ? `<div class="fc-k">Buteurs</div><div class="fc-sc">${sc.map(x => `<span>N°${esc(x.num)}${x.nom ? ' ' + esc(x.nom) : ''} <b>${x.n}</b></span>`).join('')}</div>` : ''}</div>`;
    }
    function overlay(s) {
      const o = s.ov, live = o && Date.now() - o.ts < (DUR[o.type] || 0);
      const key = live ? o.id + JSON.stringify([s.live, s.compo, s.res]) : ''; if (key === ovKey) return; ovKey = key;
      const box = $('evOv');
      stage.classList.toggle('ov-on', !!live && o.type !== 'mvp');
      if (!live) { box.innerHTML = ''; return }
      clearTimeout(overlay.t); overlay.t = setTimeout(() => { ovKey = '#'; overlay(SC.get()) }, (DUR[o.type] || 0) - (Date.now() - o.ts) + 50);
      const v = (o.data && o.data.ville) || (s.live && s.live.ville) || s.ville || SC.VILLES[0], ts = teams(v);
      if (o.type === 'fiche') {
        const L = s.live || {}; const A = ts[L.a], B = ts[L.b]; if (!A || !B) { box.innerHTML = ''; return }
        const rows = SC.table(v, s, false), m = L.slot ? SC.bracket(v, s)[L.slot] : null;
        box.innerHTML = `<div class="ov fiche"><div class="ov-h"><span>Avant-match</span><b>${esc(L.phase || 'Poule')}${m ? ' · ' + esc(m.lab) + (m.heure ? ' · ' + esc(m.heure) : '') : ''}</b><span>${esc(T.villes[v].nom)}</span></div>
          <div class="fi">${teamCol(v, A, rows, null, s)}<div class="fi-vs">VS</div>${teamCol(v, B, rows, null, s)}</div></div>`;
      } else if (o.type === 'fin') {
        const r = (s.res[v] || []).find(x => x.ts === (o.data || {}).ts); if (!r) { box.innerHTML = ''; return }
        const A = ts[r.a], B = ts[r.b], rows = SC.table(v, s, false);
        const g = side => { const gl = (r.goals || []).filter(x => x.t === (side === 'a' ? r.a : r.b)), named = gl.filter(x => x.num), rest = gl.length - named.length;
          return named.map(x => `N°${esc(x.num)}${(n => n ? ' ' + esc(n) : '')(SC.playerName(s, v, x.t, x.num))}`).concat(rest ? [(named.length ? '+ ' : '') + rest + ' but' + (rest > 1 ? 's' : '')] : []).join(' · ') };
        const ko = r.phase && r.phase !== 'Poule', w = ko ? SC.winner(r) : null, rk = t => rows.findIndex(x => x.t.i === t.i) + 1;
        const after = ko ? (w !== null ? `<div class="fn-q">${r.phase === 'Finale' || r.phase === 'Grande finale' ? 'Champion' : 'Qualifié pour le tour suivant'} : <b>${esc(ts[w].nom)}</b>${r.tab ? ' (tirs au but)' : ''}</div>` : '')
          : `<div class="fn-cl"><span>${teamEmblem(A, 30)}<b>${esc(A.nom)}</b> ${ord(rk(A))} au classement</span><span>${teamEmblem(B, 30)}<b>${esc(B.nom)}</b> ${ord(rk(B))} au classement</span></div>`;
        box.innerHTML = `<div class="ov fin"><div class="ov-h"><span>Fin du match</span><b>${esc(r.phase || 'Poule')}</b><span>${esc(T.villes[v].nom)}</span></div>
          <div class="fn"><div class="fn-t">${teamEmblem(A, 130)}<div class="fc-n">${esc(A.nom)}</div><div class="fn-g">${g('a')}</div></div>
          <div class="fn-s">${r.sa}<i>–</i>${r.sb}</div>
          <div class="fn-t">${teamEmblem(B, 130)}<div class="fc-n">${esc(B.nom)}</div><div class="fn-g">${g('b')}</div></div></div>${after}</div>`;
      } else if (o.type === 'mvp') {
        const d = o.data || {}, t = ts[d.t]; if (!t) { box.innerHTML = ''; return }
        const nom = SC.playerName(s, v, t.i, d.num);
        box.innerHTML = `<div class="ov mvp"><div class="mv-k">Homme du match</div>${teamEmblem(t, 150)}<div class="mv-n">${d.num ? `<span>N°${esc(d.num)}</span>` : ''}${esc(nom || t.nom)}</div>${nom ? `<div class="mv-t">${esc(t.nom)}</div>` : ''}</div>`;
      } else if (o.type === 'reseaux') {
        box.innerHTML = `<div class="ov res"><div class="mv-k">Suis la Tekka</div><div class="rs">${SC.reseaux().map(r => `<div class="soc ${esc(r.type)}"><span class="mq-ic">${SC.ICONS[r.type] || SC.ICONS.site}</span><span>${esc(r.nom)}</span><b>${esc(r.compte)}</b></div>`).join('')}</div></div>`;
      }
    }

    // ---------- alertes qualifié / éliminé
    function alerts(s) {
      const list = (s.alerts || []).filter(a => Date.now() - a.ts < 9000);
      const key = list.map(a => a.id).join(); if (key === alKey) return; alKey = key;
      $('evAl').innerHTML = list.map(a => { const t = teams(a.ville)[a.t]; return t ? `<div class="al ${a.type === 'Q' ? 'q' : 'e'}">${teamEmblem(t, 40)}<span>${a.type === 'Q' ? 'Qualifié pour les quarts' : 'Éliminé'}</span><b>${esc(t.nom)}</b></div>` : '' }).join('');
      if (list.length) { clearTimeout(alerts.t); alerts.t = setTimeout(() => { alKey = '#'; alerts(SC.get()) }, 9100) }
    }

    // ---------- pronostic du chat Twitch (!1 / !2), lecture anonyme du chat
    const chan = (T.chaineTwitch || String(T.twitch || '').split('/').pop() || '').toLowerCase().replace(/^#/, '');
    let ws = null, votes = {}, voteId = null;
    function ircStart() {
      if (ws || !chan) return;
      try { ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443') } catch (e) { ws = null; return }
      ws.onopen = () => { ws.send('PASS SCHMOOPIIE'); ws.send('NICK justinfan' + Math.floor(1000 + Math.random() * 80000)); ws.send('JOIN #' + chan) };
      ws.onmessage = e => String(e.data).split('\r\n').forEach(l => {
        if (l.startsWith('PING')) { ws.send('PONG :tmi.twitch.tv'); return }
        const m = l.match(/^:([^!]+)![^ ]+ PRIVMSG #[^ ]+ :(.*)$/); if (m) vote(m[1].toLowerCase(), m[2]);
      });
      ws.onclose = () => { ws = null; setTimeout(() => { if (S.prono && S.prono.open) ircStart() }, 5000) };
      ws.onerror = () => { };
    }
    function vote(user, msg) {
      const p = S.prono; if (!p || !p.open || p.id !== voteId) return;
      const ts = teams(p.ville || (S.live || {}).ville || SC.VILLES[0]), w = msg.trim().split(/\s+/)[0].toLowerCase().replace(/^!/, '');
      const A = ts[p.a], B = ts[p.b]; let c = null;
      if (w === '1' || (A && w === abbr(A).toLowerCase())) c = 'a'; else if (w === '2' || (B && w === abbr(B).toLowerCase())) c = 'b';
      if (c) { votes[user] = c; prKey = ''; prono(S) }
    }
    function prono(s) {
      const p = s.prono, show = p && (p.open || Date.now() - (p.closed || 0) < 15000);
      if (p && p.id !== voteId) { voteId = p.id; votes = {} }
      if (p && p.open) ircStart();
      const na = Object.values(votes).filter(x => x === 'a').length, nb = Object.values(votes).filter(x => x === 'b').length, tot = na + nb;
      const key = show ? [p.id, p.open, na, nb].join() : ''; if (key === prKey) return; prKey = key;
      if (!show) { $('evProno').innerHTML = ''; return }
      const ts = teams(p.ville || (s.live && s.live.ville) || s.ville || SC.VILLES[0]), A = ts[p.a], B = ts[p.b]; if (!A || !B) { $('evProno').innerHTML = ''; return }
      const pa = tot ? Math.round(na * 100 / tot) : 50, pb = tot ? 100 - pa : 50;
      $('evProno').innerHTML = `<div class="pr"><div class="pr-h">Pronostic du chat ${p.open ? '<span>EN COURS</span>' : '<span class="cl">TERMINÉ</span>'}</div>
        ${p.open ? `<div class="pr-how">Tape <b>!1</b> pour ${esc(abbr(A))} ou <b>!2</b> pour ${esc(abbr(B))}</div>` : ''}
        <div class="pr-r">${teamEmblem(A, 30)}<b>${esc(abbr(A))}</b><span class="pr-bar"><i style="width:${pa}%"></i></span><em>${pa}%</em></div>
        <div class="pr-r">${teamEmblem(B, 30)}<b>${esc(abbr(B))}</b><span class="pr-bar b"><i style="width:${pb}%"></i></span><em>${pb}%</em></div>
        <div class="pr-n">${tot} vote${tot > 1 ? 's' : ''}</div></div>`;
      if (!p.open) { clearTimeout(prono.t); prono.t = setTimeout(() => { prKey = '#'; prono(SC.get()) }, 15100 - (Date.now() - (p.closed || 0))) }
    }

    SC.watch(s => { S = s; card(s.live); shootout(s.live); overlay(s); alerts(s); prono(s); tick() });
  }
  window.SCE = { bindEvents };
})();
