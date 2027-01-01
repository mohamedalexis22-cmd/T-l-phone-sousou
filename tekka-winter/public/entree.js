// Entrée public : compteurs en direct + liste des noms (recherche, entrée/sortie manuelle, sur place, exclusion)
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let live = null;
  let filter = 'all';
  async function load() {
    if (!localStorage.getItem('tw_scan')) return;
    try {
      live = await call('GET', '/api/spect/live');
    } catch { return; }
    $('#lvIn').textContent = live.stats.inside;
    $('#lvEnt').textContent = live.stats.entered;
    $('#lvTot').textContent = live.stats.total;
    if (!$('#list').classList.contains('hidden')) render();
  }
  function render() {
    const q = $('#lq').value.trim().toLowerCase();
    const rows = live.list.filter((x) => {
      if (q && !`${x.first} ${x.last} ${x.last} ${x.first} ${x.code}`.toLowerCase().includes(q)) return false;
      if (filter === 'in') return x.inside;
      if (filter === 'wait') return !x.entries && !x.banned;
      if (filter === 'out') return x.entries && !x.inside && !x.banned;
      if (filter === 'ban') return x.banned;
      return true;
    });
    $('#lrows').innerHTML = rows.slice(0, 200).map((x) => {
      const st = x.banned ? `⛔ exclu${x.ban_reason ? ' · ' + esc(x.ban_reason) : ''}` : x.inside ? `🟢 présent depuis ${esc(x.last_in)}` : x.entries ? `sorti à ${esc(x.last_out || '')}` : 'pas encore venu';
      const act = x.banned
        ? `<button data-unban="${x.id}">Réintégrer</button>`
        : (x.inside ? `<button data-out="${x.id}">⬆️ Sortie</button>` : `<button class="primary" data-in="${x.id}">⬇️ Entrée</button>`) + `<button class="red" data-ban="${x.id}">⛔</button>`;
      return `<div class="pr ${x.banned ? 'ban' : ''}"><div class="nm"><b>${esc(x.first)} ${esc(x.last)}</b><small>${esc(x.code)} · ${st}</small></div>${act}</div>`;
    }).join('') || '<p class="muted">Personne ne correspond.</p>';
  }
  $('#openList').onclick = () => { $('#list').classList.remove('hidden'); load().then(render); };
  $('#closeList').onclick = () => $('#list').classList.add('hidden');
  $('#lq').addEventListener('input', () => live && render());
  document.querySelectorAll('#list .tabs button').forEach((b) => (b.onclick = () => {
    filter = b.dataset.f;
    document.querySelectorAll('#list .tabs button').forEach((x) => x.classList.toggle('on', x === b));
    render();
  }));
  $('#lrows').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.in || b.dataset.out) {
        const r = await call('POST', '/api/spect/move', { id: +(b.dataset.in || b.dataset.out), mode: b.dataset.in ? 'in' : 'out' });
        $('#list').classList.add('hidden');
        show(r);
      } else if (b.dataset.ban) {
        const reason = prompt('Exclure cette personne du gymnase ?\nMotif (facultatif) :', '');
        if (reason === null) return;
        await call('POST', '/api/spect/ban', { id: +b.dataset.ban, banned: true, reason });
      } else if (b.dataset.unban) {
        if (!confirm('Réintégrer cette personne ?')) return;
        await call('POST', '/api/spect/ban', { id: +b.dataset.unban, banned: false });
      }
    } catch (err) { alert(err.message); }
    load();
  });
  $('#walk').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!confirm(`Inscrire ${f.first.value} ${f.last.value} sur place ?\nLa personne doit accepter oralement le règlement du tournoi.`)) return;
    try {
      const r = await call('POST', '/api/spect/walkin', { first: f.first.value, last: f.last.value });
      f.reset();
      $('#list').classList.add('hidden');
      show(r);
    } catch (err) { alert(err.message); }
    load();
  };
  load();
  setInterval(load, 8000);
  $('#loginForm').addEventListener('submit', () => setTimeout(load, 1500));
  // après chaque scan, on rafraîchit les compteurs
  const _hide = window.hide;
  window.hide = function () { _hide(); load(); };
})();
