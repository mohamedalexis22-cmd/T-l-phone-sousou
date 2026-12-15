// Shared code for every Tekka Winter scene.
(() => {
  const T = window.TEKKA;
  const COLORS = ['#9d2bff', '#22d3ee', '#ff2e9a', '#2ef2a8'];
  const Q = new URLSearchParams(location.search);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- stage: 1920x1080 scaled to the window
  function fit() {
    const st = document.querySelector('.stage'); if (!st) return;
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    st.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px,${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
  }
  addEventListener('resize', fit);

  // ---------- background: Champions-League-like light curves
  function lines(seed = 1) {
    let r = seed * 9301 + 49297;
    const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    let p = '';
    for (let i = 0; i < 9; i++) {
      const y0 = -200 + rnd() * 1400, y1 = -200 + rnd() * 1400, cx = 300 + rnd() * 1300, cy = -300 + rnd() * 1700;
      const w = 1 + rnd() * 2.5, o = .18 + rnd() * .35;
      p += `<path d="M-200 ${y0.toFixed(0)} Q ${cx.toFixed(0)} ${cy.toFixed(0)} 2120 ${y1.toFixed(0)}" stroke="url(#lg${i % 3})" stroke-width="${w.toFixed(1)}" opacity="${o.toFixed(2)}"/>`;
    }
    return `<svg class="bg-lines" viewBox="0 0 1920 1080" preserveAspectRatio="none"><defs>
      <linearGradient id="lg0"><stop offset="0" stop-color="#3b5bff" stop-opacity="0"/><stop offset=".5" stop-color="#7fa2ff"/><stop offset="1" stop-color="#3b5bff" stop-opacity="0"/></linearGradient>
      <linearGradient id="lg1"><stop offset="0" stop-color="#22d3ee" stop-opacity="0"/><stop offset=".6" stop-color="#22d3ee"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient>
      <linearGradient id="lg2"><stop offset="0" stop-color="#9d2bff" stop-opacity="0"/><stop offset=".4" stop-color="#c07bff"/><stop offset="1" stop-color="#9d2bff" stop-opacity="0"/></linearGradient>
      </defs>${p}</svg><div class="vignette"></div>`;
  }

  // ---------- generated team emblems (outline crests, like the UCL draw icons)
  const SHAPES = [
    'M20 14h60v34c0 22-14 34-30 40-16-6-30-18-30-40z|M20 70 80 22',
    'M50 8 86 28v44L50 92 14 72V28z|M14 40h72',
    'M50 8a42 42 0 1 1 0 84a42 42 0 1 1 0-84z|M50 26 74 50 50 74 26 50z',
    'M20 22h60v30c0 20-14 32-30 38-16-6-30-18-30-38z|M33 12l2 5 5 .5-4 3 1 5-4-3-4 3 1-5-4-3 5-.5zM50 8l2 5 5 .5-4 3 1 5-4-3-4 3 1-5-4-3 5-.5zM67 12l2 5 5 .5-4 3 1 5-4-3-4 3 1-5-4-3 5-.5z',
    'M50 6 78 50 50 94 22 50z|M50 6v88M22 50h56',
    'M18 16h64v30c0 24-16 36-32 42-16-6-32-18-32-42z|M50 34a12 12 0 1 1 0 24a12 12 0 1 1 0-24z',
    'M24 12h52v40c0 18-12 30-26 36-14-6-26-18-26-36z|M50 12v76',
    'M30 8h40l20 42-20 42H30L10 50z|M30 8 70 92',
    'M50 8a42 42 0 1 1 0 84a42 42 0 1 1 0-84z|M26 40 50 62 74 40',
    'M16 18 50 8l34 10v30c0 22-16 36-34 42-18-6-34-20-34-42z|M30 38 50 54 70 38M30 56 50 72 70 56',
    'M36 8h28l22 22v32L64 92H36L14 62V30z|M50 28l6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1z',
  ];
  function emblem(i, size = 80, flag = '', color) {
    const [a, b] = SHAPES[i % SHAPES.length].split('|');
    const c = color || COLORS[i % COLORS.length];
    const f = flag ? `<span class="flag"><img src="assets/flags/${esc(flag)}.svg" alt="" onerror="this.parentNode.remove()"></span>` : '';
    return `<span class="emb" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100">
      <path d="${a}" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
      <path d="${b}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/></svg>${f}</span>`;
  }

  // ---------- teams
  function teams(ville) {
    const offset = ville === 'troyes' ? T.villes.romilly.equipes.length : 0;
    return T.villes[ville].equipes.map((e, i) => ({ ...e, i, g: offset + i, ville }));
  }
  const teamEmblem = (t, size) => emblem(t.g, size, t.code);

  // ---------- camera frame
  function cam(x, y, w, h, label = 'CAMÉRA') {
    if (Q.get('cam') === '0') return '';
    return `<div class="cam" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div class="hole">${label}</div><div class="tag"><i></i>LIVE</div></div>`;
  }
  const brand = (both = true) => `<div class="brand">${both ? '<img class="winter" src="assets/logo_winter.png" alt="Tekka Winter">' : ''}<img src="assets/logo_tekka.png" alt="Tekka"></div>`;

  // ---------- shared state (localStorage, shared by every browser source in OBS)
  const KEY = 'tekkaWinter.v1';
  const blank = () => ({ romilly: { matches: [], current: null, msg: null }, troyes: { matches: [], current: null, msg: null }, ville: 'romilly', t: 0 });
  function load() { try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}) } catch { return blank() } }
  function save(s) { s.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { } }
  function watch(cb) {
    let last = '';
    const tick = () => { let raw = ''; try { raw = localStorage.getItem(KEY) || '' } catch { } if (raw !== last) { last = raw; cb(load()) } };
    addEventListener('storage', tick); setInterval(tick, 800); tick();
  }

  // ---------- draw logic: every team plays K different opponents
  const K = T.matchsParEquipe;
  function degrees(n, m) { const d = Array(n).fill(0); m.forEach(([a, b]) => { d[a]++; d[b]++ }); return d }
  const paired = (m, a, b) => m.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  function feasible(n, m) {
    const need = degrees(n, m).map(d => K - d);
    if (need.some(v => v < 0) || need.reduce((s, v) => s + v, 0) % 2) return false;
    const adj = Array.from({ length: n }, () => new Set()); m.forEach(([a, b]) => { adj[a].add(b); adj[b].add(a) });
    let steps = 0;
    const go = () => {
      if (++steps > 200000) return true;
      const a = need.findIndex(v => v > 0); if (a < 0) return true;
      for (let b = 0; b < n; b++) {
        if (b === a || need[b] <= 0 || adj[a].has(b)) continue;
        need[a]--; need[b]--; adj[a].add(b); adj[b].add(a);
        const ok = go();
        need[a]++; need[b]++; adj[a].delete(b); adj[b].delete(a);
        if (ok) return true;
      }
      return false;
    };
    return go();
  }
  // why a pick is refused (null = ok)
  function refuse(n, m, a, b) {
    if (a === b) return 'C’est la même équipe';
    if (paired(m, a, b)) return 'Ce match est déjà tiré';
    const d = degrees(n, m);
    if (d[a] >= K) return 'Cette équipe a déjà ses ' + K + ' matchs';
    if (d[b] >= K) return 'Cette équipe a déjà ses ' + K + ' matchs';
    if (!feasible(n, [...m, [a, b]])) return 'Ce match bloquerait la fin du tirage';
    return null;
  }
  function randomPick(n, m, a) {
    const opts = [...Array(n).keys()].filter(b => !refuse(n, m, a, b));
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
  }
  const opponents = (m, a) => m.map(([x, y]) => x === a ? y : y === a ? x : null).filter(v => v !== null);

  // ---------- coloured-letter title (like the Canal+ "starting soon")
  function glitchText(txt, every = 4) {
    let k = 0;
    return [...txt].map(ch => ch === ' ' ? ' ' : `<span class="${(k++ % every === 0) ? 'hot' : ''}">${esc(ch)}</span>`).join('');
  }

  function sweep(stage, color) {
    let s = stage.querySelector('.sweep');
    if (!s) { s = document.createElement('div'); s.className = 'sweep'; s.innerHTML = '<i></i><i></i><i></i>'; stage.appendChild(s) }
    if (color) s.style.setProperty('--c', color);
    s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
  }

  window.TK = { T, Q, esc, fit, lines, emblem, teams, teamEmblem, cam, brand, load, save, watch, degrees, paired, feasible, refuse, randomPick, opponents, glitchText, sweep, COLORS, K };
})();
