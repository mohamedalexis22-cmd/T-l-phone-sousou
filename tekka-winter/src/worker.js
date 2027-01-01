// Tekka Winter — cartes d'accès vestiaire
// Worker Cloudflare : API admin + scanner + carte joueur + synchro Apple Wallet (WalletWallet)

import { computeState, fmtDay, fmtSlot, fmtTime, zonedToUtc } from './time.js';
import ASSETS from './assets.gen.js';
import { playerTeam } from './teams.js';

const UA = 'tekka-winter-access/1.0';

// ---------- utilitaires ----------
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const bad = (msg, status = 400) => json({ error: msg }, status);

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64u = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

function randomToken() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return hex(b);
}
async function sha256(s) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}
async function safeEqual(secret, a, b) {
  // compare les HMAC pour éviter les fuites de timing
  const [x, y] = await Promise.all([hmac(secret, String(a)), hmac(secret, String(b))]);
  return x === y;
}

// ---------- sessions ----------
async function makeSession(env, role) {
  const payload = b64u(JSON.stringify({ r: role, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }));
  return payload + '.' + (await hmac(env.SESSION_SECRET, payload));
}
async function readSession(env, request) {
  const h = request.headers.get('authorization') || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [payload, sig] = tok.split('.');
  if (!payload || !sig) return null;
  if ((await hmac(env.SESSION_SECRET, payload)) !== sig) return null;
  try {
    const s = JSON.parse(unb64u(payload));
    return s.exp > Date.now() ? s.r : null;
  } catch {
    return null;
  }
}

// ---------- base ----------
async function getSettings(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
  const s = { auto_color: '1', grace_min: '7' };
  for (const r of results) s[r.key] = r.value;
  return s;
}
const setSetting = (env, key, value) =>
  env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .bind(key, String(value))
    .run();

const graceOf = (settings) => Math.min(60, Math.max(0, Number(settings.grace_min) || 0));

const monthKey = (ts) => new Date(ts).toISOString().slice(0, 7);
async function opsUsed(env) {
  const r = await env.DB.prepare('SELECT ops FROM usage WHERE month=?').bind(monthKey(Date.now())).first();
  return r ? r.ops : 0;
}
const addOp = (env) =>
  env.DB.prepare('INSERT INTO usage(month,ops) VALUES(?,1) ON CONFLICT(month) DO UPDATE SET ops=ops+1')
    .bind(monthKey(Date.now()))
    .run();

async function loadPlayers(env, where = '', binds = []) {
  const { results: players } = await env.DB.prepare(`SELECT * FROM players ${where} ORDER BY team, name`).bind(...binds).all();
  if (!players.length) return [];
  const { results: slots } = await env.DB.prepare('SELECT * FROM slots ORDER BY start_ts').all();
  const by = new Map(players.map((p) => [p.id, (p.slots = [])]));
  for (const s of slots) by.get(s.player_id)?.push(s);
  const { results: snacks } = await env.DB.prepare('SELECT player_id, item, ts FROM snacks').all();
  const sn = new Map(snacks.map((x) => [x.player_id, x]));
  for (const p of players) p.snack = sn.get(p.id) || null;
  return players;
}

async function createPlayer(env, { name, team = '', phone = '' }) {
  name = String(name || '').trim().slice(0, 60);
  if (!name) throw new Error('nom manquant');
  const token = randomToken();
  const r = await env.DB.prepare('INSERT INTO players(code,token,name,team,phone,created_at) VALUES(?,?,?,?,?,?)')
    .bind(token, token, name, String(team).trim().slice(0, 40), String(phone).trim().slice(0, 30), Date.now())
    .run();
  const id = r.meta.last_row_id;
  await env.DB.prepare('UPDATE players SET code=? WHERE id=?').bind('TW-' + String(id).padStart(3, '0'), id).run();
  return id;
}

// ---------- carte Apple Wallet ----------
function buildPass(env, p, state, settings) {
  const tz = env.TIMEZONE;
  const auto = settings.auto_color !== '0';
  const slotsText = p.slots.length ? p.slots.map((s) => fmtSlot(s, tz)).join('\n') : 'Pas encore de créneau';
  const vestiaire = auto ? (state.color === 'green' ? '🟢 ' + (state.room || 'ACCÈS') : '🔴 PAS D’ACCÈS') : 'Voir créneau';
  const back = [{ label: 'Créneaux vestiaire', value: slotsText }];
  // (le détail n'est pas mis ici : il change à minuit et coûterait des opérations pour rien)
  if (auto) back.push({ label: 'Statut', value: state.label });
  if (settings.origin) back.push({ label: 'Carte en direct', value: settings.origin + '/c/' + p.token });
  back.push({
    label: 'Stand crêpes / eau',
    value: p.snack
      ? `Déjà pris : ${p.snack.item === 'crepe' ? '🥞 crêpe' : '💧 bouteille d’eau'} à ${fmtTime(p.snack.ts, tz)}`
      : '🎁 1 crêpe OU 1 bouteille d’eau offerte : présente ce QR au stand',
  });
  back.push({ label: 'Info', value: 'Présente ce QR code à l’entrée du vestiaire. C’est le scan qui fait foi.' });
  return {
    logoText: '❄ ' + env.EVENT_NAME + ' ❄',
    organizationName: env.EVENT_NAME,
    description: `Carte d'accès ${env.EVENT_NAME}`,
    colorPreset: 'dark', // carte noire ; le statut 🟢/🔴 est dans le champ VESTIAIRE
    barcodeValue: 'TW:' + p.token,
    barcodeFormat: 'QR',
    barcodeAltText: p.code,
    headerFields: [
      { label: 'CRÊPE / EAU', value: p.snack ? (p.snack.item === 'crepe' ? '🥞 PRISE' : '💧 PRISE') : '🎁 1 OFFERTE', changeMessage: 'Stand : %@' },
      { label: 'CARTE', value: p.code },
    ],
    primaryFields: [{ label: 'JOUEUR', value: p.name }],
    secondaryFields: [
      { label: 'ÉQUIPE', value: playerTeam(p.team).label },
      { label: 'VESTIAIRE', value: vestiaire, changeMessage: 'Vestiaire : %@' },
    ],
    backFields: back,
    sharingProhibited: true,
  };
}

async function ww(env, method, path, body) {
  const res = await fetch(env.WW_API + path, {
    method,
    headers: {
      authorization: 'Bearer ' + env.WW_API_KEY,
      'content-type': 'application/json',
      'user-agent': UA,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const e = new Error(data.error || data.reason || 'HTTP ' + res.status);
    e.status = res.status;
    e.reason = data.reason;
    throw e;
  }
  return data;
}

// Crée / met à jour / révoque les cartes. Max `budget` appels par passage (limite Cloudflare gratuit = 50).
async function syncWallet(env, budget = 40) {
  if (!env.WW_API_KEY) return { skipped: 'clé WalletWallet absente' };
  const settings = await getSettings(env);
  const limit = Number(env.WW_MONTHLY_LIMIT || 1000);
  let used = await opsUsed(env);
  const now = Date.now();
  const players = await loadPlayers(env);
  const jobs = [];

  for (const p of players) {
    if (p.status === 'eliminated') {
      if (p.ww_serial) jobs.push({ p, kind: 'revoke', prio: 3 });
      continue;
    }
    const state = computeState(p, p.slots, now, env.TIMEZONE, graceOf(settings));
    if (!p.ww_serial) {
      if (p.want_card) jobs.push({ p, kind: 'create', state, prio: 2 });
      continue;
    }
    const body = buildPass(env, p, state, settings);
    const hash = await sha256(JSON.stringify(body));
    if (hash !== p.ww_hash) jobs.push({ p, kind: 'update', body, hash, state, prio: state.color === 'green' ? 0 : 1 });
  }
  jobs.sort((a, b) => a.prio - b.prio);

  const report = { created: 0, updated: 0, revoked: 0, errors: 0, pending: 0, quota: false };
  for (const job of jobs) {
    if (budget <= 0) {
      report.pending++;
      continue;
    }
    const { p } = job;
    if (job.kind !== 'revoke' && used >= limit) {
      report.quota = true;
      report.pending++;
      continue;
    }
    budget--;
    try {
      if (job.kind === 'revoke') {
        await ww(env, 'DELETE', '/api/passes/' + encodeURIComponent(p.ww_serial)).catch((e) => {
          if (e.status !== 404) throw e;
        });
        await env.DB.prepare('UPDATE players SET ww_serial=NULL, ww_share_url=NULL, ww_hash=NULL, ww_color=NULL, ww_error=NULL WHERE id=?')
          .bind(p.id)
          .run();
        report.revoked++;
      } else if (job.kind === 'create') {
        const body = buildPass(env, p, job.state, settings);
        const hash = await sha256(JSON.stringify(body));
        const d = await ww(env, 'POST', '/api/passes', body);
        await addOp(env);
        used++;
        await env.DB.prepare('UPDATE players SET ww_serial=?, ww_share_url=?, ww_hash=?, ww_color=?, ww_error=NULL WHERE id=?')
          .bind(d.serialNumber, d.shareUrl || null, hash, body.colorPreset, p.id)
          .run();
        report.created++;
      } else {
        const d = await ww(env, 'PUT', '/api/passes/' + encodeURIComponent(p.ww_serial), job.body);
        if (!d.unchanged) {
          await addOp(env);
          used++;
        }
        await env.DB.prepare('UPDATE players SET ww_hash=?, ww_color=?, ww_error=NULL WHERE id=?')
          .bind(job.hash, job.body.colorPreset, p.id)
          .run();
        report.updated++;
      }
    } catch (e) {
      report.errors++;
      if (e.status === 429) report.quota = e.reason === 'monthly_limit';
      await env.DB.prepare('UPDATE players SET ww_error=? WHERE id=?').bind(String(e.message).slice(0, 200), p.id).run();
      if (e.status === 429 || e.status === 401) break;
    }
  }
  report.at = now;
  await setSetting(env, 'last_sync', JSON.stringify(report));
  return report;
}

// ---------- vue joueur ----------
function playerView(env, p, now, grace) {
  const state = computeState(p, p.slots, now, env.TIMEZONE, grace);
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    team: p.team,
    team_style: playerTeam(p.team),
    phone: p.phone,
    status: p.status,
    force: p.force,
    token: p.token,
    want_card: !!p.want_card,
    card: p.ww_serial ? { share_url: p.ww_share_url, color: p.ww_color } : null,
    card_error: p.ww_error,
    slots: p.slots.map((s) => ({ id: s.id, start: s.start_ts, end: s.end_ts, label: s.label, text: fmtSlot(s, env.TIMEZONE) })),
    state,
  };
}

// "2027-01-10T17:00" ou "10/01/2027 17:00" -> ms UTC (heure de Paris)
function parseLocal(str, tz) {
  str = String(str || '').trim();
  let m = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})/);
  if (m) return zonedToUtc(+m[1], +m[2], +m[3], +m[4], +m[5], tz);
  m = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2})[:h](\d{2})/);
  if (m) return zonedToUtc(+m[3], +m[2], +m[1], +m[4], +m[5], tz);
  return NaN;
}

function parseCsv(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const sep = [';', '\t', ','].find((s) => lines[0].includes(s)) || ';';
  const rows = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')));
  if (/^(nom|name|joueur)/i.test(rows[0][0])) rows.shift();
  return rows;
}

// ---------- routes API ----------
async function api(request, env, url) {
  const path = url.pathname;
  const method = request.method;
  const body = method === 'GET' ? {} : await request.json().catch(() => ({}));
  const now = Date.now();
  const tz = env.TIMEZONE;

  if (path === '/api/login' && method === 'POST') {
    const role = body.role === 'scan' ? 'scan' : 'admin';
    const expected = role === 'admin' ? env.ADMIN_PASSWORD : env.SCAN_PIN;
    if (!expected || !env.SESSION_SECRET) return bad('Serveur pas configuré (secrets manquants)', 500);
    const ok = (await safeEqual(env.SESSION_SECRET, body.password || '', expected)) ||
      (role === 'scan' && env.ADMIN_PASSWORD && (await safeEqual(env.SESSION_SECRET, body.password || '', env.ADMIN_PASSWORD)));
    if (!ok) {
      await new Promise((r) => setTimeout(r, 800));
      return bad('Mot de passe incorrect', 401);
    }
    return json({ token: await makeSession(env, role), role });
  }

  // Carte joueur publique (le token secret sert de clé)
  let m = path.match(/^\/api\/card\/([a-f0-9]{32})$/);
  if (m && method === 'GET') {
    const [p] = await loadPlayers(env, 'WHERE token=?', [m[1]]);
    if (!p) return bad('Carte inconnue', 404);
    const v = playerView(env, p, now, graceOf(await getSettings(env)));
    return json({
      code: v.code, name: v.name, team: v.team, team_style: v.team_style, status: v.status, slots: v.slots.map((s) => s.text),
      state: v.state, qr: 'TW:' + p.token,
      snack: p.snack ? { item: p.snack.item, time: fmtTime(p.snack.ts, tz) } : null, wallet_url: p.status === 'active' ? p.ww_share_url : null, event: env.EVENT_NAME,
    });
  }

  // ---- mentions légales (public) ----
  if (path === '/api/legal-info' && method === 'GET') {
    const st = await getSettings(env);
    return json(legalInfo(st));
  }

  // ---- billetterie spectateurs (public) ----
  if (path === '/api/spectator-info' && method === 'GET') {
    const st = await getSettings(env);
    const n = (await env.DB.prepare('SELECT count(*) n FROM spectators').first()).n;
    const max = Number(st.spect_max || 0);
    return json({ open: st.spect_open !== '0', full: max > 0 && n >= max, event: st.spect_event || 'Tekka Winter · Troyes · 2 & 3 janvier' });
  }
  if (path === '/api/spectator/register' && method === 'POST') {
    if (body.website) return json({ token: '0'.repeat(32) }); // pot de miel anti-robots
    const st = await getSettings(env);
    if (st.spect_open === '0') return bad('Les inscriptions sont fermées');
    const first = String(body.first || '').trim().slice(0, 40);
    const last = String(body.last || '').trim().slice(0, 40);
    const phone = String(body.phone || '').replace(/[^\d+ ]/g, '').trim().slice(0, 20);
    if (!first || !last) return bad('Prénom et nom obligatoires');
    // 5 acceptations séparées, toutes obligatoires
    const c = body.consents || {};
    const missing = CONSENTS.filter((k) => c[k.key] !== true);
    if (missing.length) return bad('Merci de cocher : ' + missing.map((k) => k.short).join(', '));
    const max = Number(st.spect_max || 0);
    const n = (await env.DB.prepare('SELECT count(*) n FROM spectators').first()).n;
    if (max > 0 && n >= max) return bad('Complet : plus de billets disponibles');
    if (phone) {
      const same = (await env.DB.prepare('SELECT count(*) n FROM spectators WHERE phone=?').bind(phone).first()).n;
      if (same >= 6) return bad('Trop de billets avec ce numéro');
    }
    const token = randomToken();
    // preuve d'acceptation du règlement : date/heure + version
    const r = await env.DB.prepare('INSERT INTO spectators(token,code,first,last,phone,created_at,consent_at,consent_version,consents) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(token, token, first, last, phone, now, now, legalInfo(st).version, JSON.stringify(Object.fromEntries(CONSENTS.map((k) => [k.key, 'coché'])))).run();
    const id = r.meta.last_row_id;
    await env.DB.prepare('UPDATE spectators SET code=? WHERE id=?').bind('S-' + String(id).padStart(4, '0'), id).run();
    return json({ token });
  }
  m = path.match(/^\/api\/spectator\/([a-f0-9]{32})$/);
  if (m && method === 'GET') {
    const sp = await env.DB.prepare('SELECT * FROM spectators WHERE token=?').bind(m[1]).first();
    if (!sp) return bad('Billet introuvable', 404);
    const st = await getSettings(env);
    return json({ first: sp.first, last: sp.last, code: sp.code, qr: 'SP:' + sp.token, inside: !!sp.inside, banned: !!sp.banned,
      last_in: sp.last_in ? fmtTime(sp.last_in, tz) : null,
      consent: sp.consent_at ? { at: fmtDay(sp.consent_at, tz) + ' ' + fmtTime(sp.consent_at, tz), version: sp.consent_version, boxes: consentSummary(sp) } : null, event: st.spect_event || 'Tekka Winter · Troyes · 2 & 3 janvier' });
  }

  const role = await readSession(env, request);
  if (!role) return bad('Non connecté', 401);

  // ---- scanner entrée public ----
  if (path === '/api/spectator/scan' && method === 'POST') {
    const raw = String(body.value || '').trim().slice(0, 200);
    const dir = body.mode === 'out' ? 'out' : 'in';
    let sp;
    const t = raw.match(/^SP:([a-f0-9]{32})$/i);
    if (t) sp = await env.DB.prepare('SELECT * FROM spectators WHERE token=?').bind(t[1].toLowerCase()).first();
    else {
      const c = raw.toUpperCase().replace(/\s/g, '').match(/^S-?(\d{1,5})$/);
      if (c) sp = await env.DB.prepare('SELECT * FROM spectators WHERE code=?').bind('S-' + c[1].padStart(4, '0')).first();
    }
    const log = (color, code, detail, who) =>
      env.DB.prepare('INSERT INTO scans(player_id,ts,color,code,detail,raw) VALUES(?,?,?,?,?,?)').bind(null, now, color, code, detail, who).run();
    if (!sp) {
      const player = raw.startsWith('TW:') || /^TW-?\d+$/i.test(raw) ? await findPlayer(env, raw) : null;
      if (player) return json({ color: 'warn', label: 'CARTE JOUEUR', detail: 'Ce n’est pas un billet spectateur — les joueurs passent par le vestiaire', player: { name: player.name, code: player.code, team_style: playerTeam(player.team) } });
      return json({ color: 'red', label: 'BILLET INCONNU', detail: 'QR non reconnu — billet faux ou supprimé' });
    }
    return json(await spMove(env, sp, dir, now, tz));
  }

  // ---- gestion de l'entrée (bénévoles + admin) ----
  if (path === '/api/spect/live' && method === 'GET') {
    const [{ results }, feed] = await Promise.all([
      env.DB.prepare('SELECT * FROM spectators ORDER BY last, first').all(),
      env.DB.prepare("SELECT ts, code, detail, raw FROM scans WHERE code LIKE 'SP_%' ORDER BY ts DESC LIMIT 40").all(),
    ]);
    // flux par quart d'heure (entrées / sorties) sur les dernières 12 h
    const { results: moves } = await env.DB.prepare("SELECT ts, code FROM scans WHERE code IN ('SP_IN','SP_OUT') AND ts > ?").bind(now - 12 * 3600e3).all();
    const buckets = new Map();
    for (const mv of moves) {
      const k = Math.floor(mv.ts / 900e3) * 900e3;
      const b = buckets.get(k) || { t: k, in: 0, out: 0 };
      mv.code === 'SP_IN' ? b.in++ : b.out++;
      buckets.set(k, b);
    }
    return json({
      stats: { total: results.length, entered: results.filter((x) => x.entries > 0).length, inside: results.filter((x) => x.inside).length, banned: results.filter((x) => x.banned).length },
      list: results.map((x) => ({ id: x.id, code: x.code, first: x.first, last: x.last, inside: !!x.inside, entries: x.entries, banned: !!x.banned, ban_reason: x.ban_reason || '',
        last_in: x.last_in ? fmtTime(x.last_in, tz) : null, last_out: x.last_out ? fmtTime(x.last_out, tz) : null })),
      feed: feed.results.map((f) => ({ time: fmtTime(f.ts, tz), code: f.code, detail: f.detail, who: f.raw })),
      flow: [...buckets.values()].sort((a, b) => a.t - b.t).map((b) => ({ time: fmtTime(b.t, tz), in: b.in, out: b.out })),
    });
  }
  if (path === '/api/spect/move' && method === 'POST') {
    const sp = await env.DB.prepare('SELECT * FROM spectators WHERE id=?').bind(Number(body.id)).first();
    if (!sp) return bad('Spectateur introuvable', 404);
    return json(await spMove(env, sp, body.mode === 'out' ? 'out' : 'in', now, tz, 'manuel'));
  }
  if (path === '/api/spect/walkin' && method === 'POST') {
    // inscription sur place (sans téléphone) : accord oral au règlement, noté comme tel
    const first = String(body.first || '').trim().slice(0, 40);
    const last = String(body.last || '').trim().slice(0, 40);
    if (!first || !last) return bad('Prénom et nom obligatoires');
    const st = await getSettings(env);
    const max = Number(st.spect_max || 0);
    const n = (await env.DB.prepare('SELECT count(*) n FROM spectators').first()).n;
    if (max > 0 && n >= max) return bad('Complet : plus de places');
    const token = randomToken();
    const r = await env.DB.prepare('INSERT INTO spectators(token,code,first,last,phone,created_at,consent_at,consent_version,consents) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(token, token, first, last, '', now, now, legalInfo(st).version + ' (sur place, accord oral)', JSON.stringify(Object.fromEntries(CONSENTS.map((k) => [k.key, 'oral'])))).run();
    const id = r.meta.last_row_id;
    await env.DB.prepare('UPDATE spectators SET code=? WHERE id=?').bind('S-' + String(id).padStart(4, '0'), id).run();
    const sp = await env.DB.prepare('SELECT * FROM spectators WHERE id=?').bind(id).first();
    return json(await spMove(env, sp, 'in', now, tz, 'sur place'));
  }
  if (path === '/api/spect/ban' && method === 'POST') {
    const sp = await env.DB.prepare('SELECT * FROM spectators WHERE id=?').bind(Number(body.id)).first();
    if (!sp) return bad('Spectateur introuvable', 404);
    const reason = String(body.reason || '').trim().slice(0, 120);
    if (body.banned) {
      await env.DB.prepare('UPDATE spectators SET banned=1, ban_reason=?, inside=0, last_out=CASE WHEN inside=1 THEN ? ELSE last_out END WHERE id=?').bind(reason, now, sp.id).run();
      await env.DB.prepare('INSERT INTO scans(player_id,ts,color,code,detail,raw) VALUES(?,?,?,?,?,?)')
        .bind(null, now, 'red', 'SP_BAN', 'Exclu' + (reason ? ' : ' + reason : ''), '👥 ' + sp.first + ' ' + sp.last).run();
    } else {
      await env.DB.prepare('UPDATE spectators SET banned=0, ban_reason=NULL WHERE id=?').bind(sp.id).run();
      await env.DB.prepare('INSERT INTO scans(player_id,ts,color,code,detail,raw) VALUES(?,?,?,?,?,?)')
        .bind(null, now, 'green', 'SP_UNBAN', 'Réintégré', '👥 ' + sp.first + ' ' + sp.last).run();
    }
    return json({ ok: true });
  }

  // ---- stand crêpes / eau : 1 article gratuit par joueur ----
  if (path === '/api/snack' && method === 'POST') {
    const raw = String(body.value || '').trim().slice(0, 200);
    const p = await findPlayer(env, raw);
    const who = p && { code: p.code, name: p.name, team_style: playerTeam(p.team) };
    if (!p) return json({ color: 'red', code: 'INCONNU', label: 'CARTE INCONNUE', detail: 'QR non reconnu — carte fausse ou supprimée' });
    const item = body.item === 'crepe' || body.item === 'eau' ? body.item : null;
    const NAMES = { crepe: '🥞 crêpe', eau: '💧 bouteille d’eau' };
    let used = await env.DB.prepare('SELECT item, ts FROM snacks WHERE player_id=?').bind(p.id).first();
    if (!used && item) {
      // enregistrement atomique : un seul article même si deux scans arrivent en même temps
      const r = await env.DB.prepare('INSERT INTO snacks(player_id,item,ts) VALUES(?,?,?) ON CONFLICT(player_id) DO NOTHING').bind(p.id, item, now).run();
      if (r.meta.changes === 1) {
        await env.DB.prepare('INSERT INTO scans(player_id,ts,color,code,detail,raw) VALUES(?,?,?,?,?,?)')
          .bind(p.id, now, 'green', item === 'crepe' ? 'CREPE' : 'EAU', 'Stand : ' + NAMES[item] + ' donnée', '').run();
        return json({ color: 'green', code: 'DONNE', label: item === 'crepe' ? 'CRÊPE OFFERTE' : 'EAU OFFERTE', detail: NAMES[item] + ' — c’est noté', player: who });
      }
      used = await env.DB.prepare('SELECT item, ts FROM snacks WHERE player_id=?').bind(p.id).first();
    }
    if (used) {
      if (item) await env.DB.prepare('INSERT INTO scans(player_id,ts,color,code,detail,raw) VALUES(?,?,?,?,?,?)')
        .bind(p.id, now, 'red', 'DEJA_PRIS', 'Stand : déjà pris', '').run();
      return json({ color: 'red', code: 'DEJA_PRIS', label: 'DÉJÀ UTILISÉ', detail: `${NAMES[used.item]} déjà prise à ${fmtTime(used.ts, tz)}`, player: who });
    }
    return json({ color: 'choice', code: 'DISPO', label: 'À DROIT À 1 ARTICLE', detail: 'Crêpe ou bouteille d’eau ?', player: who });
  }

  // ---- scanner ----
  if (path === '/api/scan' && method === 'POST') {
    const raw = String(body.value || '').trim().slice(0, 200);
    const p = await findPlayer(env, raw);
    let result;
    if (!p) result = { color: 'red', code: 'INCONNU', label: 'CARTE INCONNUE', detail: 'QR non reconnu — carte fausse ou supprimée' };
    else result = computeState(p, p.slots, now, tz, graceOf(await getSettings(env)));
    await env.DB.prepare('INSERT INTO scans(player_id,ts,color,code,detail,raw) VALUES(?,?,?,?,?,?)')
      .bind(p ? p.id : null, now, result.color, result.code, result.detail || '', p ? '' : raw.slice(0, 60))
      .run();
    return json({ ...result, player: p ? { code: p.code, name: p.name, team: p.team, team_style: playerTeam(p.team), slots: p.slots.map((s) => fmtSlot(s, tz)) } : null, time: fmtTime(now, tz) });
  }

  if (role !== 'admin') return bad('Réservé à l’admin', 403);
  if (!(await getSettings(env)).origin || url.searchParams.has('o')) await setSetting(env, 'origin', url.origin);

  // ---- admin ----
  if (path === '/api/state' && method === 'GET') {
    const [players, settings, used, scans, snacks] = await Promise.all([
      loadPlayers(env),
      getSettings(env),
      opsUsed(env),
      env.DB.prepare(
        `SELECT s.*, p.name, p.code AS pcode, p.team FROM scans s LEFT JOIN players p ON p.id=s.player_id ORDER BY s.ts DESC LIMIT 60`
      ).all(),
      env.DB.prepare('SELECT player_id, item, ts FROM snacks').all(),
    ]);
    const snackBy = new Map(snacks.results.map((x) => [x.player_id, { item: x.item, time: fmtTime(x.ts, tz) }]));
    if (settings.origin !== url.origin) await setSetting(env, 'origin', url.origin);
    return json({
      now,
      tz,
      players: players.map((p) => ({ ...playerView(env, p, now, graceOf(settings)), snack: snackBy.get(p.id) || null })),
      snacks: { crepe: snacks.results.filter((x) => x.item === 'crepe').length, eau: snacks.results.filter((x) => x.item === 'eau').length },
      settings: { auto_color: settings.auto_color !== '0', grace_min: graceOf(settings), has_key: !!env.WW_API_KEY, last_sync: settings.last_sync ? JSON.parse(settings.last_sync) : null },
      usage: { used, limit: Number(env.WW_MONTHLY_LIMIT || 1000) },
      scans: scans.results.map((s) => ({ ...s, time: fmtTime(s.ts, tz) })),
    });
  }

  if (path === '/api/players' && method === 'POST') {
    try {
      if (body.start || body.end) checkSlot(body.start, body.end, tz);
      const id = await createPlayer(env, body);
      if (body.start && body.end) await addSlot(env, [id], body.start, body.end, tz);
      return json({ id });
    } catch (e) {
      return bad(e.message);
    }
  }

  if (path === '/api/import' && method === 'POST') {
    const rows = parseCsv(body.csv);
    const errors = [];
    let added = 0;
    for (const [i, r] of rows.entries()) {
      const [name, team = '', phone = '', start = '', end = ''] = r;
      try {
        if (start || end) checkSlot(start, end, tz);
        const id = await createPlayer(env, { name, team, phone });
        if (start && end) await addSlot(env, [id], start, end, tz);
        added++;
      } catch (e) {
        errors.push(`ligne ${i + 1} : ${e.message}`);
      }
    }
    return json({ added, errors });
  }

  m = path.match(/^\/api\/players\/(\d+)$/);
  if (m && method === 'PATCH') {
    const f = {};
    for (const k of ['name', 'team', 'phone']) if (typeof body[k] === 'string') f[k] = body[k].trim().slice(0, 60);
    if (f.name === '') return bad('nom manquant');
    const keys = Object.keys(f);
    if (keys.length)
      await env.DB.prepare(`UPDATE players SET ${keys.map((k) => k + '=?').join(',')} WHERE id=?`).bind(...keys.map((k) => f[k]), +m[1]).run();
    return json({ ok: true });
  }
  if (m && method === 'DELETE') {
    const p = await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(+m[1]).first();
    if (!p) return bad('introuvable', 404);
    if (p.ww_serial && env.WW_API_KEY)
      await ww(env, 'DELETE', '/api/passes/' + encodeURIComponent(p.ww_serial)).catch(() => {});
    await env.DB.batch([
      env.DB.prepare('DELETE FROM slots WHERE player_id=?').bind(p.id),
      env.DB.prepare('DELETE FROM snacks WHERE player_id=?').bind(p.id),
      env.DB.prepare('UPDATE scans SET player_id=NULL, raw=? WHERE player_id=?').bind(p.code + ' (supprimé)', p.id),
      env.DB.prepare('DELETE FROM players WHERE id=?').bind(p.id),
    ]);
    return json({ ok: true });
  }

  if (path === '/api/bulk' && method === 'POST') {
    const ids = (body.ids || []).map(Number).filter(Boolean);
    if (!ids.length) return bad('aucun joueur sélectionné');
    const sqlFor = (q) => ({
      eliminate: `UPDATE players SET status='eliminated', force='' WHERE id IN (${q})`,
      reactivate: `UPDATE players SET status='active' WHERE id IN (${q})`,
      force_green: `UPDATE players SET force='green' WHERE id IN (${q})`,
      force_red: `UPDATE players SET force='red' WHERE id IN (${q})`,
      force_auto: `UPDATE players SET force='' WHERE id IN (${q})`,
      make_cards: `UPDATE players SET want_card=1 WHERE id IN (${q})`,
      clear_slots: `DELETE FROM slots WHERE player_id IN (${q})`,
      set_team: `UPDATE players SET team=? WHERE id IN (${q})`,
      snack_reset: `DELETE FROM snacks WHERE player_id IN (${q})`,
    })[body.action];
    if (body.action === 'add_slot') {
      try {
        await addSlot(env, ids, body.start, body.end, tz, body.label);
      } catch (e) {
        return bad(e.message);
      }
    } else if (sqlFor('?')) {
      // D1 accepte 100 variables max par requête : on découpe
      const stmts = [];
      for (let i = 0; i < ids.length; i += 90) {
        const chunk = ids.slice(i, i + 90);
        const binds = body.action === 'set_team' ? [String(body.team || '').trim().slice(0, 40), ...chunk] : chunk;
        stmts.push(env.DB.prepare(sqlFor(chunk.map(() => '?').join(','))).bind(...binds));
      }
      await env.DB.batch(stmts);
    } else return bad('action inconnue');
    return json({ ok: true, count: ids.length });
  }

  m = path.match(/^\/api\/slots\/(\d+)$/);
  if (m && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM slots WHERE id=?').bind(+m[1]).run();
    return json({ ok: true });
  }

  if (path === '/api/settings' && method === 'POST') {
    if ('auto_color' in body) await setSetting(env, 'auto_color', body.auto_color ? '1' : '0');
    if ('grace_min' in body) await setSetting(env, 'grace_min', String(Math.min(60, Math.max(0, Math.round(Number(body.grace_min) || 0)))));
    return json({ ok: true });
  }

  if (path === '/api/sync' && method === 'POST') return json(await syncWallet(env));

  if (path === '/api/spectators' && method === 'GET') {
    const [{ results }, st] = await Promise.all([env.DB.prepare('SELECT * FROM spectators ORDER BY created_at DESC').all(), getSettings(env)]);
    return json({
      settings: { open: st.spect_open !== '0', max: Number(st.spect_max || 0), event: st.spect_event || 'Tekka Winter · Troyes · 2 & 3 janvier', ...legalInfo(st) },
      stats: { total: results.length, entered: results.filter((x) => x.entries > 0).length, inside: results.filter((x) => x.inside).length },
      list: results.map((x) => ({ id: x.id, code: x.code, first: x.first, last: x.last, phone: x.phone, inside: !!x.inside, entries: x.entries, banned: !!x.banned, ban_reason: x.ban_reason || '',
        created: fmtTime(x.created_at, tz), consent: x.consent_at ? fmtDay(x.consent_at, tz) + ' ' + fmtTime(x.consent_at, tz) + ' · v' + x.consent_version + (consentSummary(x) ? ' · ' + consentSummary(x) + ' cases' : '') : null, last_in: x.last_in ? fmtTime(x.last_in, tz) : null, last_out: x.last_out ? fmtTime(x.last_out, tz) : null })),
    });
  }
  if (path === '/api/spectators/settings' && method === 'POST') {
    if ('open' in body) await setSetting(env, 'spect_open', body.open ? '1' : '0');
    if ('max' in body) await setSetting(env, 'spect_max', String(Math.max(0, Math.round(Number(body.max) || 0))));
    if (typeof body.event === 'string' && body.event.trim()) await setSetting(env, 'spect_event', body.event.trim().slice(0, 80));
    for (const k of ['org_name', 'org_address', 'org_email', 'legal_version'])
      if (typeof body[k] === 'string' && body[k].trim()) await setSetting(env, k, body[k].trim().slice(0, 120));
    return json({ ok: true });
  }
  m = path.match(/^\/api\/spectators\/(\d+)$/);
  if (m && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM spectators WHERE id=?').bind(+m[1]).run();
    return json({ ok: true });
  }
  if (path === '/api/spectators/purge' && method === 'POST') {
    await env.DB.batch([env.DB.prepare('DELETE FROM spectators'), env.DB.prepare("DELETE FROM scans WHERE code LIKE 'SP_%'")]);
    return json({ ok: true });
  }
  if (path === '/api/spectators/export' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT * FROM spectators ORDER BY last, first').all();
    const lines = ['billet;prénom;nom;téléphone;inscrit;accepté le;version du règlement;' + CONSENTS.map((k) => 'accepte : ' + k.short).join(';') + ';entré;dernière entrée;dernière sortie;présent;exclu'];
    for (const x of results)
      lines.push([x.code, x.first, x.last, x.phone, fmtTime(x.created_at, tz), x.consent_at ? fmtDay(x.consent_at, tz) + ' ' + fmtTime(x.consent_at, tz) : '', x.consent_version || '', ...CONSENTS.map((k) => { try { return JSON.parse(x.consents || '{}')[k.key] || ''; } catch { return ''; } }), x.entries ? 'oui' : 'non', x.last_in ? fmtTime(x.last_in, tz) : '', x.last_out ? fmtTime(x.last_out, tz) : '', x.inside ? 'oui' : 'non', x.banned ? 'oui' + (x.ban_reason ? ' (' + x.ban_reason + ')' : '') : 'non']
        .map((c) => String(c ?? '').replace(/;/g, ',')).join(';'));
    return new Response('\ufeff' + lines.join('\n'), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="tekka-winter-spectateurs.csv"' } });
  }

  if (path === '/api/export' && method === 'GET') {
    const players = await loadPlayers(env);
    const lines = ['code;nom;équipe;téléphone;statut;créneaux;lien carte wallet;carte en direct'];
    for (const p of players)
      lines.push(
        [p.code, p.name, p.team, p.phone, p.status, p.slots.map((s) => fmtSlot(s, tz)).join(' | '), p.ww_share_url || '', url.origin + '/c/' + p.token]
          .map((c) => String(c ?? '').replace(/;/g, ','))
          .join(';')
      );
    return new Response('\ufeff' + lines.join('\n'), {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="tekka-winter-joueurs.csv"' },
    });
  }

  return bad('Route inconnue', 404);
}

function checkSlot(start, end, tz) {
  const s = parseLocal(start, tz);
  const e = parseLocal(end, tz);
  if (!Number.isFinite(s) || !Number.isFinite(e)) throw new Error('date invalide (format : 2027-01-10 17:00)');
  if (e <= s) throw new Error('la fin doit être après le début');
  return [s, e];
}

// Entrée / sortie d'un spectateur (scan ou manuel)
async function spMove(env, sp, dir, now, tz, how = '') {
  const who = { name: sp.first + ' ' + sp.last, code: sp.code };
  const label = '👥 ' + who.name;
  const tag = how ? ` (${how})` : '';
  const log = (color, code, detail) =>
    env.DB.prepare('INSERT INTO scans(player_id,ts,color,code,detail,raw) VALUES(?,?,?,?,?,?)').bind(null, now, color, code, detail, label).run();
  if (sp.banned) {
    await log('red', 'SP_REFUS', 'Entrée refusée : exclu' + (sp.ban_reason ? ' (' + sp.ban_reason + ')' : ''));
    return { color: 'red', label: 'ACCÈS REFUSÉ', detail: 'Personne exclue' + (sp.ban_reason ? ' : ' + sp.ban_reason : '') + ' — ne pas laisser entrer', player: who };
  }
  if (dir === 'in') {
    if (sp.inside) {
      await log('red', 'SP_DEJA', 'Entrée public : déjà à l’intérieur' + tag);
      return { color: 'warn', label: 'DÉJÀ ENTRÉ', detail: `Entré à ${fmtTime(sp.last_in, tz)} — pas ressorti`, player: who };
    }
    await env.DB.prepare('UPDATE spectators SET inside=1, last_in=?, entries=entries+1 WHERE id=?').bind(now, sp.id).run();
    await log('green', 'SP_IN', 'Entrée public' + (sp.entries ? ' (retour)' : '') + tag);
    return { color: 'green', label: sp.entries ? 'BON RETOUR' : 'BIENVENUE', detail: 'Billet spectateur valide', player: who };
  }
  if (!sp.inside) return { color: 'warn', label: 'PAS ENTRÉ', detail: 'Ce spectateur n’est pas noté à l’intérieur', player: who };
  await env.DB.prepare('UPDATE spectators SET inside=0, last_out=? WHERE id=?').bind(now, sp.id).run();
  await log('green', 'SP_OUT', 'Sortie public' + tag);
  return { color: 'green', label: 'SORTIE NOTÉE', detail: 'À tout à l’heure !', player: who };
}

// Les 5 acceptations demandées à l'inscription (chacune enregistrée)
const CONSENTS = [
  { key: 'reglement', short: 'règlement' },
  { key: 'sanctions', short: 'refus d’accès / exclusion' },
  { key: 'image', short: 'droit à l’image' },
  { key: 'donnees', short: 'données personnelles' },
  { key: 'age', short: 'âge / autorisation parentale' },
];
const consentSummary = (x) => {
  try {
    const c = JSON.parse(x.consents || '{}');
    const n = CONSENTS.filter((k) => c[k.key]).length;
    return n ? `${n}/${CONSENTS.length} ${Object.values(c)[0] === 'oral' ? '(oral)' : ''}`.trim() : '';
  } catch { return ''; }
};

// Infos légales de l'organisateur (modifiables dans l'admin)
function legalInfo(st) {
  return {
    org_name: st.org_name || 'Tekka Winter',
    org_address: st.org_address || '[adresse à compléter]',
    org_email: st.org_email || '[e-mail à compléter]',
    version: st.legal_version || '1.1 du 1er janvier 2027',
    event: st.spect_event || 'Tekka Winter · Troyes · 2 & 3 janvier',
  };
}

// QR (TW:<token>), token seul ou numéro de carte (TW-042 / 42)
async function findPlayer(env, raw) {
  let p;
  const t = raw.match(/^TW:([a-f0-9]{32})$/i) || raw.match(/^([a-f0-9]{32})$/i);
  if (t) [p] = await loadPlayers(env, 'WHERE token=?', [t[1].toLowerCase()]);
  else {
    const c = raw.toUpperCase().replace(/\s/g, '').match(/^(?:TW-?)?(\d{1,4})$/);
    if (c) [p] = await loadPlayers(env, 'WHERE code=?', ['TW-' + c[1].padStart(3, '0')]);
  }
  return p;
}

async function addSlot(env, ids, start, end, tz, label = '') {
  const [s, e] = checkSlot(start, end, tz);
  label = String(label || '').trim().slice(0, 40);
  await env.DB.batch(ids.map((id) => env.DB.prepare('INSERT INTO slots(player_id,start_ts,end_ts,label) VALUES(?,?,?,?)').bind(id, s, e, label)));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await api(request, env, url);
      } catch (e) {
        console.error(e);
        return bad('Erreur serveur : ' + e.message, 500);
      }
    }
    let path = url.pathname;
    if (/^\/c\/[a-f0-9]{32}$/.test(path)) path = '/card.html';
    else if (/^\/t\/[a-f0-9]{32}$/.test(path)) path = '/billet.html';
    else if (path === '/' || path === '/admin') path = '/index.html';
    else if (!path.includes('.')) path += '.html';
    const file = ASSETS[path];
    if (!file) return new Response('Page introuvable', { status: 404 });
    return new Response(file.body, {
      headers: {
        'content-type': file.type,
        'cache-control': path.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      },
    });
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(syncWallet(env));
  },
};

export { syncWallet, buildPass, parseCsv, parseLocal };
