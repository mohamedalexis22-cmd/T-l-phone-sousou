// Tekka Winter — scanner vestiaire
const $ = (s) => document.querySelector(s);
const KEY = 'tw_scan';
// vestiaire (scan.html) ou stand crêpes / eau (snack.html)
const MODE = document.body.dataset.mode || 'vestiaire';
// entrée public : sens Entrée / Sortie
let DIR = 'in';
if (MODE === 'entree') {
  const setDir = (d) => {
    DIR = d;
    $('#dIn').classList.toggle('on', d === 'in');
    $('#dOut').classList.toggle('on', d === 'out');
    lastValue = '';
  };
  $('#dIn').onclick = () => setDir('in');
  $('#dOut').onclick = () => setDir('out');
}
let token = localStorage.getItem(KEY);
let stream = null;
let busy = false;
let lastValue = '';
let lastAt = 0;
let hideTimer;

async function call(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login') {
    logout();
    throw new Error('Session expirée');
  }
  if (!res.ok) throw new Error(d.error || 'Erreur ' + res.status);
  return d;
}

function logout() {
  token = null;
  localStorage.removeItem(KEY);
  stopCam();
  $('#scanner').classList.add('hidden');
  $('#login').classList.remove('hidden');
}

$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('#loginErr').textContent = '';
  try {
    const d = await call('POST', '/api/login', { role: 'scan', password: $('#pwd').value });
    token = d.token;
    localStorage.setItem(KEY, token);
    start();
  } catch (err) {
    $('#loginErr').textContent = err.message;
  }
};
$('#logout').onclick = () => confirm('Fermer le scanner ?') && logout();

// ---------- son ----------
let ac;
function beep(ok) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const notes = ok ? [880, 1320] : [220, 180];
    notes.forEach((f, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = ok ? 'sine' : 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.25, ac.currentTime + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + i * 0.15 + 0.14);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + i * 0.15);
      o.stop(ac.currentTime + i * 0.15 + 0.15);
    });
  } catch {}
  navigator.vibrate?.(ok ? 80 : [200, 80, 200]);
}

// ---------- résultat ----------
function show(r) {
  const el = $('#result');
  el.className = r.color;
  $('#rIcon').textContent = r.color === 'choice' ? '🎁' : r.color === 'warn' ? '⚠️' : r.color === 'green' ? (MODE === 'entree' && DIR === 'out' ? '👋' : '✅') : '⛔';
  $('#rChoice')?.classList.toggle('hidden', r.color !== 'choice');
  $('#rLabel').textContent = r.label;
  $('#rWho').textContent = r.player ? `${r.player.name}` : '';
  const ts = r.player?.team_style;
  $('#rTeam').innerHTML = '';
  $('#rTeam').classList.toggle('hidden', !r.player?.team_style);
  if (ts) {
    $('#rTeam').style.setProperty('--c1', ts.colors[0]);
    $('#rTeam').style.setProperty('--c2', ts.colors[1]);
    const sw = document.createElement('span');
    sw.className = 'sw';
    $('#rTeam').append(sw, document.createTextNode(ts.label));
  }
  $('#rCode').textContent = r.player ? r.player.code : '';
  // en vert : le numéro du vestiaire en très grand
  const room = r.color === 'green' && r.room ? r.room.split(' · ')[0] : '';
  $('#rRoom').textContent = room.toUpperCase();
  $('#rRoom').classList.toggle('hidden', !room);
  $('#rDetail').textContent = r.detail || '';
  $('#rDetail').classList.toggle('hidden', !r.detail);
  $('#rSlots').textContent = r.player?.slots?.length ? 'Créneau(x) : ' + r.player.slots.join(' / ') : '';
  clearTimeout(hideTimer);
  if (r.color === 'choice') {
    // le bénévole choisit l'article : on attend (20 s max)
    beep(true);
    hideTimer = setTimeout(hide, 20000);
    return;
  }
  beep(r.color === 'green');
  hideTimer = setTimeout(hide, r.color === 'green' ? 3500 : 6000);
}
function hide() {
  $('#result').className = 'hidden';
  busy = false;
  pending = '';
}
$('#result').onclick = (e) => {
  if ($('#result').classList.contains('choice') && !e.target.closest('[data-cancel]')) return;
  hide();
};
let pending = '';
document.querySelectorAll('[data-item]').forEach((b) =>
  b.addEventListener('click', async (e) => {
    e.stopPropagation();
    const value = pending;
    if (!value) return;
    pending = '';
    try {
      show(await call('POST', '/api/snack', { value, item: b.dataset.item }));
    } catch (err) {
      show({ color: 'red', label: 'ERREUR', detail: err.message + ' — vérifie la connexion' });
    }
  })
);

async function check(value) {
  if (busy) return;
  const now = Date.now();
  if (value === lastValue && now - lastAt < 5000) return;
  busy = true;
  lastValue = value;
  lastAt = now;
  try {
    if (MODE === 'entree') show(await call('POST', '/api/spectator/scan', { value, mode: DIR }));
    else if (MODE === 'snack') {
      pending = value;
      show(await call('POST', '/api/snack', { value }));
    } else show(await call('POST', '/api/scan', { value }));
  } catch (e) {
    show({ color: 'red', label: 'ERREUR', detail: e.message + ' — vérifie la connexion' });
  }
}

$('#manual').onsubmit = (e) => {
  e.preventDefault();
  const v = $('#manualCode').value.trim();
  if (!v) return;
  $('#manualCode').value = '';
  $('#manualCode').blur();
  lastValue = '';
  check(v);
};

// ---------- caméra ----------
async function startCam() {
  const video = $('#video');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = stream;
    await video.play();
    $('#camErr').classList.add('hidden');
    loop();
  } catch (e) {
    $('#camErr').classList.remove('hidden');
    $('#camErr').textContent = 'Caméra indisponible (' + e.name + '). Autorise la caméra dans Safari, ou tape le code de la carte en bas.';
  }
}
function stopCam() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

const canvas = $('#canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
function loop() {
  if (!stream) return;
  const video = $('#video');
  if (!busy && video.readyState >= 2) {
    // on analyse le carré central, réduit, pour aller vite
    const side = Math.min(video.videoWidth, video.videoHeight) * 0.8;
    const size = 480;
    canvas.width = canvas.height = size;
    ctx.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, size, size);
    const img = ctx.getImageData(0, 0, size, size);
    const code = jsQR(img.data, size, size, { inversionAttempts: 'dontInvert' });
    if (code?.data) check(code.data.trim());
  }
  setTimeout(() => requestAnimationFrame(loop), 120);
}

function start() {
  $('#login').classList.add('hidden');
  $('#scanner').classList.remove('hidden');
  startCam();
}
document.addEventListener('visibilitychange', () => {
  if (!token) return;
  if (document.hidden) stopCam();
  else if (!stream) startCam();
});
setInterval(() => ($('#clock').textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })), 1000);
token ? start() : logout();
