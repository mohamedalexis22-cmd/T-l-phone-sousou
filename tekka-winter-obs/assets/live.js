// Pièces communes des scènes de live (fond avec trous transparents, ticker, J-x)
(() => {
  const { T, Q, esc } = TK;

  // Fond DA avec des trous transparents (caméra, jeu, chat...). holes = [[x,y,w,h], ...]
  function bg(holes = [], opts = {}) {
    const m = holes.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#000"/>`).join('');
    const frames = holes.map(([x, y, w, h], i) => `<rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="${h + 6}" rx="6" fill="none" stroke="url(#fr)" stroke-width="2"/>`).join('');
    return `<svg class="lv-bg" viewBox="0 0 1920 1080"><defs>
      <radialGradient id="bgg" cx=".5" cy="-.1" r="1.1"><stop offset="0" stop-color="#17224a"/><stop offset=".45" stop-color="#0c1024"/><stop offset="1" stop-color="#060709"/></radialGradient>
      <linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b04a"/><stop offset=".45" stop-color="#e9dfc7"/><stop offset="1" stop-color="#2f6bff"/></linearGradient>
      <mask id="holes"><rect width="1920" height="1080" fill="#fff"/>${m}</mask></defs>
      ${opts.clear ? '' : '<rect width="1920" height="1080" fill="url(#bgg)" mask="url(#holes)"/>'}${opts.noFrames ? '' : frames}</svg>`;
  }

  // arches fines sur les côtés (sans grain ni vignette, OK sur une caméra)
  function arches(h = 1080) {
    const side = (x0, dir) => ['#d8b04a', '#2f6bff', '#e9dfc7'].map((c, k) => {
      const x = x0 + dir * k * 12, top = 130 + k * 12, ctrl = 34 + k * 12, end = x0 + dir * (200 + k * 6);
      const d = `M${x} ${h + 40} V${top} Q${x} ${ctrl} ${end} ${ctrl - 16}`;
      return `<path d="${d}" stroke="${c}" stroke-width="2" opacity=".55"/><path class="run" d="${d}" stroke="${c}" stroke-width="3"/>`;
    }).join('');
    return `<svg class="bg-lines" viewBox="0 0 1920 1080" preserveAspectRatio="none">${side(22, 1)}${side(1898, -1)}</svg>`;
  }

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
    let i = 0;
    const show = () => {
      el.innerHTML = `<span class="lv-msg">${esc(list[i % list.length])}</span>`; i++;
    };
    show(); setInterval(show, (parseFloat(Q.get('msg')) || 8) * 1000);
  }

  // titre du live : ?titre=Débat foot
  const titre = () => Q.get('titre') || '';

  window.LV = { bg, arches, jxHTML, ticker, titre };
})();
