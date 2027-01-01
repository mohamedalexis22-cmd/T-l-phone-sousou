// Tekka Winter — administration
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KEY = 'tw_admin';
let token = localStorage.getItem(KEY);
let data = null;
const selected = new Set();

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2800);
}

async function call(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && path !== '/api/login') {
    logout();
    throw new Error('Session expirée');
  }
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || 'Erreur ' + res.status);
  return d;
}

function logout() {
  token = null;
  localStorage.removeItem(KEY);
  $('#app').classList.add('hidden');
  $('#login').classList.remove('hidden');
}

$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('#loginErr').textContent = '';
  try {
    const d = await call('POST', '/api/login', { role: 'admin', password: $('#pwd').value });
    token = d.token;
    localStorage.setItem(KEY, token);
    start();
  } catch (err) {
    $('#loginErr').textContent = err.message;
  }
};
$('#logout').onclick = logout;

// ---------- rendu ----------
const pill = (state) =>
  `<span class="pill ${state.color}" title="${esc(state.detail)}"><span class="dot"></span>${esc(state.label)}</span>`;

// un joueur peut être dans plusieurs équipes : "Tekka Romilly / Suède"
const teamsOf = (p) => (p.team || '').split(' / ').map((t) => t.trim()).filter(Boolean);

// équipe avec drapeaux et pastille 2 couleurs
const teamHtml = (p) => {
  const st = p.team_style;
  const dot = `<span class="tdot" style="background:linear-gradient(90deg,${st.colors[0]} 50%,${st.colors[1]} 50%)"></span>`;
  return dot + esc(st.label);
};

function matches(p) {
  const q = $('#q').value.trim().toLowerCase();
  if (q && !`${p.name} ${p.team} ${p.code}`.toLowerCase().includes(q)) return false;
  const t = $('#fTeam').value;
  if (t && !teamsOf(p).includes(t)) return false;
  switch ($('#fState').value) {
    case 'active': return p.status === 'active';
    case 'eliminated': return p.status === 'eliminated';
    case 'green': return p.state.color === 'green';
    case 'soon': return p.state.code === 'TROP_TOT';
    case 'noslot': return p.status === 'active' && !p.slots.length;
    case 'nocard': return p.status === 'active' && !p.card;
  }
  return true;
}

function cardCell(p) {
  if (p.status === 'eliminated') return '<span class="pill grey">désactivée</span>';
  if (p.card_error) return `<span class="pill orange" title="${esc(p.card_error)}">⚠︎ erreur</span>`;
  if (p.card) return '<span class="pill grey">💳 Wallet</span>';
  if (p.want_card) return '<span class="pill grey">en attente…</span>';
  return '<span class="muted small">—</span>';
}

function render() {
  if (!data) return;
  const { players, usage, settings, scans, now } = data;
  const active = players.filter((p) => p.status === 'active');
  $('#tActive').textContent = active.length;
  $('#tGreen').textContent = active.filter((p) => p.state.color === 'green').length;
  const withCard = active.filter((p) => p.card).length;
  const waiting = active.filter((p) => p.want_card && !p.card).length;
  $('#tCards').textContent = `${withCard} / ${active.length}`;
  $('#tCardsSub').textContent = waiting ? `${waiting} en cours de création (≈ 40 / min)` : '';
  $('#tOps').textContent = `${usage.used} / ${usage.limit}`;
  $('#tSnack').textContent = data.snacks.crepe + data.snacks.eau;
  $('#tSnackSub').textContent = `🥞 ${data.snacks.crepe} crêpe(s) · 💧 ${data.snacks.eau} eau(x)`;
  const pct = Math.min(100, (usage.used / usage.limit) * 100);
  const bar = $('#tOpsBar');
  bar.style.width = pct + '%';
  bar.className = pct >= 95 ? 'full' : pct >= 75 ? 'hot' : '';

  const warns = [];
  if (!settings.has_key) warns.push('Clé WalletWallet pas encore configurée : les cartes Wallet ne seront pas créées (le scanner fonctionne quand même).');
  if (settings.last_sync?.quota) warns.push('Quota WalletWallet du mois atteint : les cartes ne se mettent plus à jour. Le scanner, lui, continue de fonctionner normalement.');
  $('#warn').innerHTML = warns.map(esc).join('<br>');
  $('#warn').classList.toggle('hidden', !warns.length);

  // équipes
  const teams = [...new Set(players.flatMap(teamsOf))].sort((a, b) => a.localeCompare(b, 'fr'));
  const cur = $('#fTeam').value;
  $('#fTeam').innerHTML = '<option value="">Toutes les équipes</option>' + teams.map((t) => `<option ${t === cur ? 'selected' : ''}>${esc(t)}</option>`).join('');
  $('#teams').innerHTML = teams.map((t) => `<option value="${esc(t)}">`).join('');

  const list = players.filter(matches);
  $('#empty').classList.toggle('hidden', players.length > 0);
  $('#rows').innerHTML = list
    .map((p) => {
      const slots = p.slots
        .map((s) => {
          const cls = s.start <= now && now < s.end ? 'now' : s.end <= now ? 'past' : '';
          return `<span class="slot ${cls}">${esc(s.text)}<button data-delslot="${s.id}" title="Supprimer">×</button></span>`;
        })
        .join('');
      const force = p.force ? ` <span class="pill grey" title="forcé par l'admin">forcé</span>` : '';
      return `<tr data-id="${p.id}" class="${selected.has(p.id) ? 'sel' : ''} ${p.status === 'eliminated' ? 'elim' : ''}">
        <td><input type="checkbox" data-check="${p.id}" ${selected.has(p.id) ? 'checked' : ''}></td>
        <td><div class="name">${esc(p.name)}</div><div class="code">${esc(p.code)}${p.snack ? ` · <span title="déjà pris au stand">${p.snack.item === 'crepe' ? '🥞' : '💧'} ${esc(p.snack.time)}</span>` : ''}</div></td>
        <td>${p.team ? teamHtml(p) : '<span class="muted">—</span>'}</td>
        <td>${slots || '<span class="muted small">aucun</span>'}</td>
        <td>${pill(p.state)}${force}</td>
        <td>${cardCell(p)}</td>
        <td><div class="acts">
          <button data-send="${p.id}" title="Envoyer la carte">📤</button>
          <button data-edit="${p.id}" title="Modifier">✎</button>
          <button data-del="${p.id}" title="Supprimer">🗑</button>
        </div></td></tr>`;
    })
    .join('');
  $('#checkAll').checked = list.length > 0 && list.every((p) => selected.has(p.id));

  $('#scanList').innerHTML =
    scans
      .map(
        (s) => `<li><span class="t">${esc(s.time)}</span><span class="d ${s.color}"></span>
        <span>${esc(s.name || s.raw || 'inconnu')} <small>${esc(s.code)}${s.detail ? ' · ' + esc(s.detail) : ''}</small></span></li>`
      )
      .join('') || '<li class="muted small">Aucun scan pour l’instant.</li>';

  $('#autoColor').checked = settings.auto_color;
  if (document.activeElement !== $('#graceMin')) $('#graceMin').value = settings.grace_min;
  const ls = settings.last_sync;
  $('#syncInfo').textContent = ls
    ? `Dernière synchro Wallet : ${new Date(ls.at).toLocaleTimeString('fr-FR')} — ${ls.created} créée(s), ${ls.updated} mise(s) à jour, ${ls.revoked} désactivée(s), ${ls.errors} erreur(s)${ls.pending ? `, ${ls.pending} en attente` : ''}.`
    : 'Pas encore de synchro Wallet.';
  updateSelbar();
}

function updateSelbar() {
  for (const id of [...selected]) if (!data.players.some((p) => p.id === id)) selected.delete(id);
  $('#selCount').textContent = selected.size;
  $('#selbar').classList.toggle('hidden', selected.size === 0);
}

async function refresh() {
  try {
    data = await call('GET', '/api/state');
    render();
  } catch (e) {
    if (token) toast(e.message);
  }
}

// ---------- événements tableau ----------
$('#rows').addEventListener('click', async (e) => {
  const t = e.target.closest('[data-check],[data-delslot],[data-send],[data-edit],[data-del]');
  if (!t) return;
  if (t.dataset.check) {
    const id = +t.dataset.check;
    t.checked ? selected.add(id) : selected.delete(id);
    t.closest('tr').classList.toggle('sel', t.checked);
    $('#checkAll').checked = false;
    return updateSelbar();
  }
  if (t.dataset.delslot) {
    await call('DELETE', '/api/slots/' + t.dataset.delslot);
    return refresh();
  }
  const p = data.players.find((x) => x.id === +(t.dataset.send || t.dataset.edit || t.dataset.del));
  if (t.dataset.edit) return openPlayer(p);
  if (t.dataset.del) {
    if (!confirm(`Supprimer ${p.name} ? Sa carte Wallet sera désactivée.`)) return;
    await call('DELETE', '/api/players/' + p.id);
    toast('Joueur supprimé');
    return refresh();
  }
  if (t.dataset.send) return sendCard(p);
});

$('#checkAll').onchange = (e) => {
  const list = data.players.filter(matches);
  for (const p of list) e.target.checked ? selected.add(p.id) : selected.delete(p.id);
  render();
};
for (const id of ['#q', '#fTeam', '#fState']) $(id).addEventListener('input', render);

function sendCard(p) {
  const live = location.origin + '/c/' + p.token;
  const lines = [`Salut ${p.name} 👋 Voici ta carte d'accès TEKKA WINTER.`];
  if (p.card?.share_url) lines.push(`👉 Ajoute-la à ton Apple Wallet : ${p.card.share_url}`);
  lines.push(`📱 Ta carte en direct (vert = accès vestiaire) : ${live}`);
  if (p.slots.length) lines.push(`🕔 Ton passage au vestiaire : ${p.slots.map((s) => s.text).join(', ')}`);
  lines.push('Présente le QR code à l’entrée du vestiaire.');
  const msg = lines.join('\n');
  let phone = (p.phone || '').replace(/[^\d+]/g, '');
  if (/^0\d{9}$/.test(phone)) phone = '33' + phone.slice(1);
  phone = phone.replace(/^\+/, '');
  const choice = prompt(
    `Envoyer la carte de ${p.name}\n\n1 = WhatsApp${phone ? '' : ' (choisir le contact)'}\n2 = SMS\n3 = Copier le message\n\n${p.card ? '' : '⚠︎ Pas encore de carte Wallet : seul le lien « carte en direct » sera envoyé.'}`,
    '1'
  );
  if (choice === '1') window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  else if (choice === '2') location.href = `sms:${p.phone || ''}${/iPhone|iPad/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(msg)}`;
  else if (choice === '3') navigator.clipboard.writeText(msg).then(() => toast('Message copié'));
}

// ---------- ajout / modif ----------
let editing = null;
function openPlayer(p) {
  editing = p || null;
  const f = $('#fPlayer');
  f.reset();
  $('#dPlayerTitle').textContent = p ? `Modifier ${p.name}` : 'Nouveau joueur';
  $('#newSlot').classList.toggle('hidden', !!p);
  if (p) {
    f.name.value = p.name;
    f.team.value = p.team;
    f.phone.value = p.phone;
  }
  $('#dPlayer').showModal();
}
$('#bAdd').onclick = () => openPlayer();
$('#dPlayer').addEventListener('close', async () => {
  if ($('#dPlayer').returnValue !== 'ok') return;
  const f = $('#fPlayer');
  const body = { name: f.name.value, team: f.team.value, phone: f.phone.value };
  try {
    if (editing) await call('PATCH', '/api/players/' + editing.id, body);
    else await call('POST', '/api/players', { ...body, start: f.start.value, end: f.end.value });
    toast(editing ? 'Modifié' : 'Joueur ajouté');
    refresh();
  } catch (e) {
    alert(e.message);
  }
});

// ---------- import / export ----------
$('#bImport').onclick = () => {
  $('#fImport').reset();
  $('#dImport').showModal();
};
$('#csvFile').onchange = async (e) => {
  const file = e.target.files[0];
  if (file) $('#fImport').csv.value = await file.text();
};
$('#dImport').addEventListener('close', async () => {
  if ($('#dImport').returnValue !== 'ok') return;
  try {
    const d = await call('POST', '/api/import', { csv: $('#fImport').csv.value });
    alert(`${d.added} joueur(s) importé(s).` + (d.errors.length ? '\n\nErreurs :\n' + d.errors.join('\n') : ''));
    refresh();
  } catch (e) {
    alert(e.message);
  }
});
$('#bExport').onclick = async () => {
  const res = await fetch('/api/export', { headers: { authorization: 'Bearer ' + token } });
  const blob = await res.blob();
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'tekka-winter-joueurs.csv' });
  a.click();
};

// ---------- actions groupées ----------
async function bulk(action, extra = {}, msg) {
  try {
    await call('POST', '/api/bulk', { ids: [...selected], action, ...extra });
    toast(msg || 'OK');
    refresh();
  } catch (e) {
    alert(e.message);
  }
}
$('#sSlot').onclick = () => {
  $('#fSlot').reset();
  $('#dSlotN').textContent = selected.size;
  $('#dSlot').showModal();
};
$('#dSlot').addEventListener('close', () => {
  if ($('#dSlot').returnValue !== 'ok') return;
  const f = $('#fSlot');
  bulk('add_slot', { start: f.start.value, end: f.end.value, label: f.label.value }, 'Créneau ajouté');
});
$('#sClear').onclick = () => confirm(`Effacer tous les créneaux de ${selected.size} joueur(s) ?`) && bulk('clear_slots', {}, 'Créneaux effacés');
$('#sTeam').onclick = () => {
  const t = prompt('Nouvelle équipe pour la sélection :');
  if (t !== null) bulk('set_team', { team: t }, 'Équipe changée');
};
$('#sCards').onclick = () => {
  const n = [...selected].filter((id) => {
    const p = data.players.find((x) => x.id === id);
    return p && p.status === 'active' && !p.card;
  }).length;
  if (!n) return toast('Ils ont déjà tous une carte');
  if (confirm(`Créer ${n} carte(s) Apple Wallet ?\nÇa utilise ${n} opération(s) WalletWallet (reste ce mois : ${data.usage.limit - data.usage.used}).`))
    bulk('make_cards', {}, 'Création lancée (≈ 40 cartes / minute)').then(() => call('POST', '/api/sync').then(refresh).catch(() => {}));
};
$('#sGreen').onclick = () => bulk('force_green', {}, 'Forcé au vert');
$('#sRed').onclick = () => bulk('force_red', {}, 'Forcé au rouge');
$('#sAuto').onclick = () => bulk('force_auto', {}, 'Retour au mode créneau');
$('#sElim').onclick = () =>
  confirm(`Éliminer ${selected.size} joueur(s) ? Leur carte Wallet sera désactivée et le scan sera rouge.`) && bulk('eliminate', {}, 'Éliminé(s)');
$('#sReact').onclick = () => bulk('reactivate', {}, 'Réactivé(s)');
$('#sSnack').onclick = () =>
  confirm(`Redonner droit à une crêpe / eau à ${selected.size} joueur(s) ?`) && bulk('snack_reset', {}, 'Droit à la crêpe / eau rendu');
$('#sNone').onclick = () => {
  selected.clear();
  render();
};

// ---------- réglages ----------
$('#bSettings').onclick = () => $('#dSettings').showModal();
$('#autoColor').onchange = async (e) => {
  await call('POST', '/api/settings', { auto_color: e.target.checked });
  toast(e.target.checked ? 'Couleur automatique activée' : 'Couleur automatique désactivée');
  refresh();
};
$('#graceMin').onchange = async (e) => {
  await call('POST', '/api/settings', { grace_min: e.target.value });
  toast(`Tolérance : ${e.target.value} min`);
  refresh();
};
$('#bSync').onclick = async () => {
  $('#bSync').disabled = true;
  try {
    const r = await call('POST', '/api/sync');
    toast(r.skipped || `Synchro : ${r.created} créée(s), ${r.updated} maj, ${r.errors} erreur(s)`);
    refresh();
  } catch (e) {
    alert(e.message);
  }
  $('#bSync').disabled = false;
};

// ---------- spectateurs ----------
let spData = null;
async function spRefresh() {
  const [d, lv] = await Promise.all([call('GET', '/api/spectators'), call('GET', '/api/spect/live')]);
  spData = d;
  const { stats, settings, list } = spData;
  $('#spBanned').textContent = lv.stats.banned;
  const mx = Math.max(1, ...lv.flow.map((b) => Math.max(b.in, b.out)));
  $('#spFlow').innerHTML = lv.flow.length
    ? lv.flow.map((b) => `<div class="bk" title="${b.time} : ${b.in} entrées, ${b.out} sorties"><span>${b.in || ''}</span><div class="bars"><i style="height:${(b.in / mx) * 86}px"></i><i class="o" style="height:${(b.out / mx) * 86}px"></i></div>${esc(b.time)}</div>`).join('')
    : '<span class="muted small">Pas encore de passage.</span>';
  const cls = { SP_IN: 'g', SP_OUT: 'w', SP_DEJA: 'w', SP_REFUS: 'r', SP_BAN: 'r', SP_UNBAN: 'g' };
  $('#spFeed').innerHTML = lv.feed.map((f) => `<li><span class="t">${esc(f.time)}</span><span class="${cls[f.code] || ''}">${esc(f.detail)}</span> — ${esc((f.who || '').replace('👥 ', ''))}</li>`).join('') || '<li class="muted">Aucun mouvement.</li>';
  $('#spTotal').textContent = stats.total + (settings.max ? ' / ' + settings.max : '');
  $('#spEntered').textContent = stats.entered;
  $('#spInside').textContent = stats.inside;
  if (document.activeElement !== $('#spMax')) $('#spMax').value = settings.max;
  if (document.activeElement !== $('#spEvent')) $('#spEvent').value = settings.event;
  $('#spOpen').checked = settings.open;
  for (const [id, k] of [['#lgName', 'org_name'], ['#lgAddr', 'org_address'], ['#lgMail', 'org_email'], ['#lgVer', 'version']])
    if (document.activeElement !== $(id)) $(id).value = settings[k];
  const q = $('#spQ').value.trim().toLowerCase();
  const f = $('#spF').value;
  $('#spRows').innerHTML = list
    .filter((x) => !q || `${x.first} ${x.last} ${x.code} ${x.phone}`.toLowerCase().includes(q))
    .filter((x) => !f || (f === 'in' ? x.inside : f === 'wait' ? !x.entries && !x.banned : f === 'out' ? x.entries && !x.inside && !x.banned : x.banned))
    .map((x) => `<tr class="${x.banned ? 'sp-ban' : ''}"><td class="code">${esc(x.code)}</td><td><b>${esc(x.first)} ${esc(x.last)}</b><div class="code">inscrit à ${esc(x.created)}</div></td>
      <td>${esc(x.phone) || '<span class="muted">—</span>'}</td>
      <td class="small">${x.consent ? '✔︎ ' + esc(x.consent) : '<span class="muted">—</span>'}</td>
      <td>${x.banned ? `<span class="pill red" title="${esc(x.ban_reason)}">⛔ EXCLU${x.ban_reason ? ' · ' + esc(x.ban_reason) : ''}</span>` : x.inside ? `<span class="pill green"><span class="dot"></span>PRÉSENT · ${esc(x.last_in)}</span>` : x.entries ? `<span class="pill grey">SORTI · ${esc(x.last_out || '')}</span>` : '<span class="pill grey">pas encore venu</span>'}</td>
      <td><div class="acts">${x.banned ? `<button data-spunban="${x.id}">Réintégrer</button>` : (x.inside ? `<button data-spout="${x.id}" title="Noter la sortie">⬆️</button>` : `<button data-spin="${x.id}" title="Noter l'entrée">⬇️</button>`) + `<button data-spban="${x.id}" title="Exclure">⛔</button>`}<button data-spdel="${x.id}" title="Supprimer">🗑</button></div></td></tr>`)
    .join('') || '<tr><td colspan="6" class="muted">Aucun spectateur inscrit pour l’instant.</td></tr>';
}
$('#spLink').textContent = $('#spLink').href = location.origin + '/billet';
$('#spScan').textContent = location.origin + '/entree';
$('#bSpect').onclick = async () => { await spRefresh(); $('#dSpect').showModal(); };
$('#spClose').onclick = () => $('#dSpect').close();
$('#spCopy').onclick = () => navigator.clipboard.writeText(location.origin + '/billet').then(() => toast('Lien copié'));
$('#spQ').addEventListener('input', spRefresh);
$('#spF').addEventListener('change', spRefresh);
$('#spOpen').onchange = async (e) => { await call('POST', '/api/spectators/settings', { open: e.target.checked }); spRefresh(); };
$('#spMax').onchange = async (e) => { await call('POST', '/api/spectators/settings', { max: e.target.value }); spRefresh(); };
for (const [id, k] of [['#lgName', 'org_name'], ['#lgAddr', 'org_address'], ['#lgMail', 'org_email'], ['#lgVer', 'legal_version']])
  $(id).onchange = async (e) => { await call('POST', '/api/spectators/settings', { [k]: e.target.value }); toast('Enregistré'); spRefresh(); };
$('#spEvent').onchange = async (e) => { await call('POST', '/api/spectators/settings', { event: e.target.value }); spRefresh(); };
$('#spRows').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  try {
    if (b.dataset.spdel) {
      if (!confirm('Supprimer ce billet ?')) return;
      await call('DELETE', '/api/spectators/' + b.dataset.spdel);
    } else if (b.dataset.spin || b.dataset.spout) {
      const r = await call('POST', '/api/spect/move', { id: +(b.dataset.spin || b.dataset.spout), mode: b.dataset.spin ? 'in' : 'out' });
      toast(r.label + (r.player ? ' — ' + r.player.name : ''));
    } else if (b.dataset.spban) {
      const reason = prompt('Exclure cette personne du gymnase ? Son billet sera refusé à l’entrée.\nMotif (facultatif) :', '');
      if (reason === null) return;
      await call('POST', '/api/spect/ban', { id: +b.dataset.spban, banned: true, reason });
      toast('Personne exclue');
    } else if (b.dataset.spunban) {
      await call('POST', '/api/spect/ban', { id: +b.dataset.spunban, banned: false });
      toast('Personne réintégrée');
    }
  } catch (err) { alert(err.message); }
  spRefresh();
});
$('#spExport').onclick = async () => {
  const res = await fetch('/api/spectators/export', { headers: { authorization: 'Bearer ' + token } });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await res.blob()), download: 'tekka-winter-spectateurs.csv' });
  a.click();
};
$('#spPurge').onclick = async () => {
  if (!confirm('Supprimer TOUS les spectateurs et leurs passages ? (à faire après l’événement, pour le RGPD)')) return;
  await call('POST', '/api/spectators/purge');
  toast('Spectateurs supprimés');
  spRefresh();
};
setInterval(() => $('#dSpect').open && document.activeElement?.id !== 'spQ' && spRefresh().catch(() => {}), 10000);

// ---------- démarrage ----------
let timer;
function start() {
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  refresh();
  clearInterval(timer);
  timer = setInterval(() => !document.querySelector('dialog[open]') && refresh(), 15000);
}
setInterval(() => ($('#clock').textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })), 1000);
token ? start() : logout();
