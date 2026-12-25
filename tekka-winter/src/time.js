// Horaires & règle d'accès au vestiaire (partagé serveur / tests)

const parts = (ts, tz, opts) =>
  Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: tz, ...opts }).formatToParts(ts).map((p) => [p.type, p.value]));

export function fmtTime(ts, tz) {
  const p = parts(ts, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${p.hour}:${p.minute}`;
}
export function fmtDay(ts, tz) {
  const p = parts(ts, tz, { weekday: 'short', day: '2-digit', month: '2-digit' });
  return `${p.weekday.replace('.', '')} ${p.day}/${p.month}`;
}
export function fmtSlot(s, tz) {
  return `${fmtDay(s.start_ts, tz)} · ${fmtTime(s.start_ts, tz)}–${fmtTime(s.end_ts, tz)}${s.label ? ' · ' + s.label : ''}`;
}

// Décalage (ms) du fuseau à un instant donné
function tzOffset(ts, tz) {
  const p = parts(ts, tz, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ts / 1000) * 1000;
}
// Heure locale (ex. Paris) -> timestamp UTC
export function zonedToUtc(y, mo, d, h, mi, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ts = guess - tzOffset(guess, tz);
  ts = guess - tzOffset(ts, tz);
  return ts;
}

// La règle : vert seulement pendant un créneau (sauf forçage admin).
// graceMin : tolérance en minutes avant le début et après la fin (ex. 7 → créneau 13h30 accepté dès 13h23)
export function computeState(player, slots, now, tz, graceMin = 0) {
  if (player.status === 'eliminated') return { color: 'red', code: 'ELIMINE', label: 'ÉLIMINÉ', detail: 'Carte désactivée' };
  if (player.force === 'red') return { color: 'red', code: 'BLOQUE', label: 'ACCÈS BLOQUÉ', detail: 'Bloqué par l’organisation' };
  if (player.force === 'green') return { color: 'green', code: 'FORCE', label: 'ACCÈS AUTORISÉ', detail: 'Autorisé par l’organisation' };
  const g = Math.max(0, Number(graceMin) || 0) * 60000;
  const sorted = [...slots].sort((a, b) => a.start_ts - b.start_ts);
  const cur = sorted.find((s) => s.start_ts - g <= now && now < s.end_ts + g);
  if (cur)
    return {
      color: 'green',
      code: 'OK',
      label: 'ACCÈS VESTIAIRE',
      room: cur.label || '',
      detail: `${cur.label ? cur.label + ' · ' : ''}${fmtTime(cur.start_ts, tz)}–${fmtTime(cur.end_ts, tz)}`,
    };
  const next = sorted.find((s) => s.start_ts - g > now);
  if (next) {
    const sameDay = fmtDay(next.start_ts, tz) === fmtDay(now, tz);
    return {
      color: 'red',
      code: 'TROP_TOT',
      label: 'TROP TÔT',
      room: next.label || '',
      detail: `créneau ${sameDay ? 'à' : 'le ' + fmtDay(next.start_ts, tz) + ' à'} ${fmtTime(next.start_ts, tz)}${next.label ? ' · ' + next.label : ''}`,
    };
  }
  if (sorted.length) return { color: 'red', code: 'TERMINE', label: 'CRÉNEAU TERMINÉ', detail: `fini à ${fmtTime(sorted.at(-1).end_ts, tz)}` };
  return { color: 'red', code: 'AUCUN', label: 'PAS DE CRÉNEAU', detail: 'Aucun passage prévu' };
}
