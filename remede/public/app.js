import { ARTS, art, seal, scene, share } from "/art.js";
const $ = (s) => document.querySelector(s);
const KEY = (location.pathname.match(/^\/m\/([\w-]{20,64})/) || [])[1];
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const pic = (n) => { const d = el("div", "a"); d.innerHTML = art(n); return d; };
const btn = (cls, txt, fn) => { const b = el("button", cls, txt); b.type = "button"; b.onclick = fn; return b; };
const REACTS = { fondu: "J'ai fondu", encore: "Encore", soigne: "Ça soigne", bisou: "Bisou" };
const DOSES = ["À prendre avant de dormir", "Dès que tu me manques", "Trois fois par jour, avec un sourire", "Sans modération"];
const IDEAS = [
  ["Parapluie", "On tient à deux dessous, si tu te rapproches."], ["Mimi", "Le truc le plus mimi que tu as fait cette semaine."], ["Rose", "La couleur, la fleur ou la chanson ?"], ["Kinder", "La nouveauté qu'on goûte en premier."], ["129", "Une promesse, c'est une promesse."],
  ["Cocon", "L'endroit où je te rangerais quand il fait froid."], ["Lumière", "Ce que tu fais aux pièces où tu entres."], ["Hâte", "De quoi as-tu hâte avec moi ?"],
  ["Douceur", "Un geste ou une phrase de toi que tu as gardé."], ["Fou rire", "Raconte le dernier que tu as eu grâce à moi."], ["Printemps", "Même en plein hiver, à cause de qui ?"],
  ["Courage", "Pour ce que j'ai à faire aujourd'hui."], ["Gourmandise", "Ce qu'on devrait manger ensemble."], ["Étoile", "Pour ce soir, si je n'arrive pas à dormir."],
  ["Chance", "Celle que tu as eue cette année."], ["Refuge", "Quand tout le monde me fatigue."], ["Frisson", "Celui dont tu ne m'as pas encore parlé."],
  ["Évidence", "Le moment où tu l'as su."], ["Pivoine", "La fleur qui rougit pour nous deux."], ["Tendresse", "Une dose, sans raison."], ["Merveille", "Un petit truc vu aujourd'hui qui t'a fait penser à moi."],
  ["Patience", "Ce qui vaut le coup d'attendre."], ["Sieste", "La meilleure position, le meilleur plaid."], ["Antidote", "Contre les mauvaises journées."], ["Secret", "Un petit, que tu n'as dit à personne."],
];
const FETES = { "01-01": "Nouvel An", "01-06": "la galette des rois", "02-02": "la Chandeleur", "02-14": "la Saint-Valentin", "03-20": "le printemps", "04-01": "le 1er avril", "05-01": "le muguet du 1er mai", "06-21": "la Fête de la musique", "07-07": "Tanabata, la fête des étoiles", "07-14": "le feu d'artifice du 14 juillet", "08-08": "la journée du chat", "10-31": "Halloween", "12-24": "le réveillon de Noël", "12-25": "Noël", "12-31": "le réveillon", "2027-02-06": "le Nouvel An lunaire", "2027-09-15": "la fête de la mi-automne" };
let st, view = "jour", month, picked = "pivoine", sig = {}, busy = false;

const api = async (path, body) => {
  const r = await fetch("/api/" + path, { method: body ? "POST" : "GET", headers: { "x-k": KEY || "", ...(body && { "content-type": "application/json" }) }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "Ça n'est pas parti. Réessaie."), { status: r.status });
  return j;
};
let tt; const toast = (m) => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2800); };
const fail = (e) => toast(e.status ? e.message : "Pas de connexion. Réessaie.");
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const dt = (d) => new Date(d + "T12:00:00");
const hour = (t) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/* Pétales */
const cv = $("#petals"), cx = cv.getContext("2d"); let ps = [], raf = 0;
function shower(n, burst) {
  if (calm) return;
  const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0);
  for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 3 + Math.random() * 8; ps.push({ x: burst ? innerWidth / 2 : Math.random() * innerWidth, y: burst ? burst : -20 - Math.random() * 300, vx: burst ? Math.cos(a) * v : 0, vy: burst ? Math.sin(a) * v - 4 : 1, r: Math.random() * 7, s: 5 + Math.random() * 7, w: Math.random() * 7, c: ["#ff9db8", "#ffc3d3", "#f0476f", "#fff8f2"][i % 4] }); }
  if (!raf) raf = requestAnimationFrame(fall);
}
function fall() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of ps) {
    p.w += .04; p.r += .03; p.vx = p.vx * .96 + Math.sin(p.w) * .06; p.vy += (1.7 - p.vy) * .03; p.x += p.vx; p.y += p.vy;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.scale(1, .55 + .45 * Math.sin(p.w * 1.6)); cx.fillStyle = p.c; cx.beginPath(); cx.moveTo(0, p.s); cx.bezierCurveTo(-p.s, 0, -p.s * .7, -p.s, 0, -p.s * .7); cx.bezierCurveTo(p.s * .7, -p.s, p.s, 0, 0, p.s); cx.fill(); cx.restore();
  }
  ps = ps.filter((p) => p.y < innerHeight + 30);
  raf = ps.length ? requestAnimationFrame(fall) : 0; if (!raf) cx.clearRect(0, 0, innerWidth, innerHeight);
}
/* Petit carillon pentatonique */
function chime() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)(), t = A.currentTime + .05;
    [587, 659, 880, 988, 1319].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(), s = t + i * .15; o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.09, s + .01); g.gain.exponentialRampToValueAtTime(.0001, s + 1.6); o.connect(g).connect(A.destination); o.start(s); o.stop(s + 1.7); });
    setTimeout(() => A.close(), 3500);
  } catch {}
}

function rx(w, by, fresh) {
  const c = el("article", "rx" + (fresh ? " new" : "")), W = el("div", "w", w.word);
  const long = Math.max(...w.word.split(/[\s-]/).map((x) => x.length));
  W.style.fontSize = Math.min(54, 460 / long) + "px";
  c.append(pic(w.art), W); if (w.note) c.append(el("p", "n", w.note));
  if (w.dose) c.append(el("p", "d", w.dose));
  c.append(el("p", "by", by)); return c;
}

function drawCounter(fresh) {
  const c = $("#counter"), t = st.theirs; c.replaceChildren();
  if (!t) {
    const e = el("div", "empty"); e.innerHTML = art("the");
    const k = btn("sub", st.knocked ? "Tu as toqué" : `Toquer chez ${st.other}`, async () => { k.disabled = true; try { await api("knock", {}); toast(`Toc toc. ${st.other} est au courant.`); k.textContent = "Tu as toqué"; st.knocked = true; } catch (x) { fail(x); k.disabled = x.status === 429; } });
    k.disabled = st.knocked;
    c.append(e, el("h1", "", "Ton remède infuse"), el("p", "lead", `${st.other} n'a pas encore préparé ton mot du jour. Il arrivera ici.`), k);
  } else if (t.sealed) {
    const p = btn("packet", null, () => open(p)); p.setAttribute("aria-label", `Ouvrir le mot de ${st.other}`);
    p.innerHTML = `<span class="in">${art(t.art)}</span><i class="flap"></i><i class="flap"></i><i class="flap"></i><i class="flap"></i><span class="seal">${seal}</span>`;
    c.append(p, el("h1", "", `De la part de ${st.other}`), el("p", "lead", "Ton remède du jour est prêt. Touche le cachet pour l'ouvrir."));
  } else {
    const card = rx(t, `Préparé par ${st.other}`, fresh), s = el("div", "stamps");
    for (const [k, v] of Object.entries(REACTS)) { const b = btn("stamp", v, async () => { if (st.theirs.react === k) return; try { await api("react", { r: k }); st.theirs.react = k; for (const x of s.children) { x.setAttribute("aria-pressed", x === b); x.classList.toggle("hit", x === b); } shower(14, b.getBoundingClientRect().top); } catch (x) { fail(x); } }); b.setAttribute("aria-pressed", t.react === k); s.append(b); }
    c.append(card, s);
  }
}
async function open(p) {
  if (busy) return; busy = true; chime(); p.classList.add("go"); navigator.vibrate?.(20);
  const r = p.getBoundingClientRect();
  try {
    const [d] = await Promise.all([api("open", {}), new Promise((k) => setTimeout(k, calm ? 50 : 1450))]);
    st.theirs = d.theirs; sig.c = JSON.stringify([st.theirs, st.other]); drawCounter(true); shower(70, r.top + r.height / 2); say(`${st.other} a bien dosé.`); purr();
  } catch (e) { p.classList.remove("go"); fail(e); } finally { busy = false; }
}

function drawMine() {
  const m = $("#mine"); m.replaceChildren();
  const slip = (w, when) => {
    const s = el("div", "slip"), d = el("div");
    d.append(el("b", "", w.word), el("p", "", when || (w.opened ? `${st.other} l'a ouvert à ${hour(w.opened)}` : `${st.other} ne l'a pas encore ouvert`)));
    s.append(pic(w.art), d); if (w.react) s.append(el("b", "stamp", REACTS[w.react]));
    return s;
  };
  m.append(el("h2", "", st.mine || st.next ? `Ton mot pour ${st.other}` : `Et toi, un mot pour ${st.other}\u00a0?`));
  if (st.mine) m.append(slip(st.mine));
  if (st.next) m.append(slip(st.next, "Caché jusqu'à demain matin"));
  if (!st.mine) m.append(btn("main", "Préparer mon mot", () => compose("today")));
  else {
    const r = el("div", "row");
    if (!st.mine.opened) r.append(btn("sub", "Modifier", () => compose("today")));
    r.append(btn("sub", st.next ? "Modifier celui de demain" : "Préparer celui de demain", () => compose("tomorrow"))); m.append(r);
  }
}

/* Le chat */
let bt; const say = (t, ms = 5200) => { $("#bubble").textContent = t; clearTimeout(bt); bt = setTimeout(() => { $("#bubble").textContent = ""; }, ms); };
const purr = () => { const s = $("#scene"); s.classList.remove("purr"); void s.offsetWidth; s.classList.add("purr"); setTimeout(() => s.classList.remove("purr"), 1500); };
const pet = () => { purr(); navigator.vibrate?.([12, 40, 12]); say(["Prrr.", "Haki veut des croquettes.", "Haki approuve ce rose.", "Encore, derrière l'oreille.", `Haki garde les mots de ${st.other}.`, "Pas touche à mes herbes.", "Trop mimi. Diagnostic posé.", "Diagnostic : tu es adorable."][Math.floor(Math.random() * 7)]); shower(6); };
function greet() {
  const h = new Date().getHours(), f = fete(st.today, 0);
  say(st.here ? `${st.other} est là en ce moment.` : f ? `Aujourd'hui, c'est ${f}\u00a0!` : `${h < 5 || h >= 22 ? "Encore debout" : h < 18 ? "Coucou" : "Bonsoir"} ${st.me}`, 6000);
}
const fete = (d) => FETES[d] || FETES[d.slice(5)];

/* Papiers */
function drawThread() {
  const t = $("#thread"); t.replaceChildren(); let day = "";
  if (!st.msgs.length) { const n = el("div", "none"); n.append(pic("papillon"), el("p", "", `Tout ce qui ne tient pas dans un seul mot, écris-le à ${st.other} ici.`)); t.append(n); }
  for (const m of st.msgs) {
    const d = new Date(m.at).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    if (d !== day) t.append(el("div", "sep", day = d));
    const p = el("div", "p" + (m.who === st.meId ? " me" : ""), m.text); p.append(el("small", "", hour(m.at))); t.append(p);
  }
  if (view === "mots") scrollTo(0, document.body.scrollHeight);
}
function badge() {
  const last = st.msgs.at(-1)?.id || 0; if (view === "mots" && !document.hidden) store.set("lu", last);
  const n = st.msgs.filter((m) => m.who !== st.meId && m.id > +(store.get("lu") || 0)).length;
  $("#badge").hidden = !n; $("#badge").textContent = n;
}
$("#say").onsubmit = async (e) => { e.preventDefault(); const i = $("#saytext"), t = i.value.trim(); if (!t || busy) return; busy = true; try { await api("msg", { text: t }); i.value = ""; i.style.height = ""; await refresh(); } catch (x) { fail(x); } finally { busy = false; } };
$("#saytext").oninput = (e) => { e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + 4 + "px"; };
$("#saytext").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(hover:hover)").matches) { e.preventDefault(); $("#say").requestSubmit(); } };

/* Armoire */
async function drawCabinet() {
  const [y, m] = month.split("-").map(Number), n = new Date(y, m, 0).getDate(), name = dt(month + "-01").toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  $("#month").textContent = name[0].toUpperCase() + name.slice(1); $("#next").disabled = month >= st.today.slice(0, 7);
  $("#total").textContent = st.total > 1 ? `${st.total} mots rangés ici, rien qu'à vous deux.` : st.total ? "Votre tout premier mot est rangé ici." : "Chaque jour remplit un tiroir.";
  const want = month; let words; try { ({ words } = await api("month?m=" + month)); } catch (e) { return fail(e); } if (want !== month) return;
  const box = $("#drawers"); box.replaceChildren(); $("#drawer").replaceChildren();
  for (let i = 1; i <= n; i++) {
    const d = `${month}-${String(i).padStart(2, "0")}`, ws = words.filter((w) => w.day === d), b = btn("dr" + (ws.length ? " has" : "") + (d === st.today ? " today" : ""), i, () => pull(b, d, ws));
    b.disabled = d > st.today; b.setAttribute("aria-label", dt(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + (ws.length ? `, ${ws.length} mot${ws.length > 1 ? "s" : ""}` : ", vide")); box.append(b);
  }
}
function pull(b, d, ws) {
  document.querySelectorAll(".dr.on").forEach((x) => x.classList.remove("on")); b.classList.add("on");
  const o = $("#drawer"), t = dt(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); o.replaceChildren(el("h3", "", t[0].toUpperCase() + t.slice(1)));
  if (!ws.length) o.append(el("p", "", "Ce tiroir est vide. Haki a peut-être dormi dedans."));
  for (const w of ws) o.append(w.sealed ? btn("main", `Ouvrir le mot de ${st.other}`, () => go("jour")) : rx(w, w.who === st.meId ? `Préparé par ${st.me}` : `Préparé par ${st.other}`));
  o.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
}
const shift = (k) => { const [y, m] = month.split("-").map(Number), d = new Date(y, m - 1 + k, 15); month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; drawCabinet(); };
$("#prev").onclick = () => shift(-1); $("#next").onclick = () => shift(1);

/* Préparer un mot */
const pick = (a) => { picked = a; for (const b of $("#farts").children) b.setAttribute("aria-pressed", b.dataset.a === a); };
for (const [a, n] of Object.entries(ARTS)) { const b = btn("", null, () => pick(a)); b.dataset.a = a; b.setAttribute("aria-label", n); b.innerHTML = art(a); $("#farts").append(b); }
for (const d of DOSES) $("#doses").append(btn("", d, () => { $("#fdose").value = d; }));
const dayPick = () => $("#cform").day.value;
function fill() {
  const w = dayPick() === "today" ? st.mine : st.next, d = dayPick() === "today" ? st.today : st.tomorrow, shut = !!w?.opened;
  $("#fword").value = w?.word || ""; $("#fnote").value = w?.note || ""; $("#fdose").value = w?.dose || ""; $("#fnote").placeholder = "Une phrase, un souvenir, n'importe quoi"; pick(w?.art || Object.keys(ARTS)[Math.floor(Math.random() * Object.keys(ARTS).length)]);
  $("#cerr").textContent = shut ? `${st.other} l'a déjà ouvert. Tu peux préparer celui de demain.` : ""; $("#csend").disabled = shut;
  let o = ""; for (let i = 0; i < 4 && !o; i++) { const x = new Date(Date.parse(d + "T12:00:00Z") + i * 864e5).toISOString().slice(0, 10), f = fete(x); if (f) o = `${i ? "Bientôt" : "Ce jour-là"}, c'est ${f}. Ça te donne une idée\u00a0?`; }
  $("#occasion").hidden = !o; $("#occasion").textContent = o;
}
function compose(day) { $("#ctitle").textContent = `Un mot pour ${st.other}`; $("#cform").day.value = day; fill(); $("#compose").showModal(); $("#compose").scrollTop = 0; }
$("#cform").querySelectorAll("[name=day]").forEach((r) => { r.onchange = fill; });
let ix = Math.floor(Math.random() * IDEAS.length);
$("#idea").onclick = () => { const [w, n] = IDEAS[ix++ % IDEAS.length]; $("#fword").value = w; $("#fnote").placeholder = n; };
$("#cform").onsubmit = async (e) => {
  e.preventDefault(); if (!$("#fword").value.trim()) { $("#cerr").textContent = "Il manque le mot."; $("#fword").focus(); return; }
  const b = $("#csend"); b.disabled = true; const day = dayPick();
  try { await api("word", { day: day === "today" ? st.today : st.tomorrow, word: $("#fword").value, note: $("#fnote").value, dose: $("#fdose").value, art: picked }); $("#compose").close(); await refresh(); shower(26); toast(day === "today" ? `C'est cacheté. ${st.other} peut l'ouvrir.` : `C'est caché. ${st.other} le verra demain.`); }
  catch (x) { $("#cerr").textContent = x.status ? x.message : "Pas de connexion. Ton mot est encore là, réessaie."; } finally { b.disabled = false; }
};
document.querySelectorAll("[data-close]").forEach((b) => { b.onclick = () => b.closest("dialog").close(); });
document.querySelectorAll("dialog").forEach((d) => { d.onclick = (e) => { if (e.target === d && e.clientY < d.getBoundingClientRect().top) d.close(); }; });

/* Réglages, notifications, widget */
const script = () => `// Petit remède : widget pour l'app Scriptable
const O = ${JSON.stringify(location.origin)}, K = ${JSON.stringify(KEY)};
const fm = FileManager.local(), dir = fm.cacheDirectory();
async function img(n) {
  const p = fm.joinPath(dir, "remede-" + n + ".png");
  if (!fm.fileExists(p)) fm.writeImage(p, await new Request(O + "/widget/" + n + ".png").loadImage());
  return fm.readImage(p);
}
const save = fm.joinPath(dir, "remede.json");
let d;
try {
  const r = new Request(O + "/api/widget"); r.headers = { "x-k": K }; r.timeoutInterval = 12;
  d = await r.loadJSON(); if (!d.from) throw 0;
  fm.writeString(save, JSON.stringify(d));
} catch (e) { d = fm.fileExists(save) ? JSON.parse(fm.readString(save)) : { from: "Petit remède" }; }
const fam = config.widgetFamily || "small", lock = fam.startsWith("accessory");
const w = new ListWidget(); w.url = O + "/m/" + K;
w.refreshAfterDate = new Date(Date.now() + 10 * 60000);
const rose = new Color("#c21f4d"), ink = new Color("#4a1230"), soft = new Color("#8a3f5e");
const title = d.word || (d.sealed ? "À ouvrir" : "Ça infuse");
const sub = d.word ? d.note : d.sealed ? "Ton remède t'attend" : "Pas encore de mot";
function line(s, size, bold, color, max, text) {
  const t = s.addText(String(text));
  t.font = bold ? new Font("HiraMinProN-W6", size) : Font.mediumRoundedSystemFont(size);
  if (!lock) t.textColor = color; t.lineLimit = max; t.minimumScaleFactor = 0.5; return t;
}
if (lock) {
  line(w, 12, false, ink, 1, d.from); line(w, 19, true, ink, 1, title);
} else {
  const wide = fam !== "small";
  try { w.backgroundImage = await img(wide ? "medium" : "small"); } catch (e) { w.backgroundColor = new Color("#ffdbe5"); }
  w.setPadding(15, 16, 14, 16);
  const top = w.addStack(); top.centerAlignContent();
  try { const i = top.addImage(await img(d.art || "the")); i.imageSize = new Size(wide ? 46 : 44, wide ? 46 : 44); } catch (e) {}
  top.addSpacer(8); line(top, 12, false, soft, 1, d.from);
  w.addSpacer();
  line(w, wide ? 32 : 25, true, rose, 1, title);
  if (sub) { w.addSpacer(3); line(w, wide ? 14 : 12, false, ink, 2, sub); }
  if (wide && d.msg) { w.addSpacer(4); line(w, 12, false, soft, 1, "« " + d.msg + " »"); }
}
Script.setWidget(w);
if (config.runsInApp) await w.presentSmall();
Script.complete();`;
function settings() {
  const b = $("#sbody"); b.replaceChildren(); const sec = (h) => { const s = el("section"); s.append(el("h3", "", h)); b.append(s); return s; }, list = (s, a) => { const o = el("ol"); a.forEach((x) => o.append(el("li", "", x))); s.append(o); };
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), droid = /Android/.test(navigator.userAgent), app = matchMedia("(display-mode:standalone)").matches || navigator.standalone;
  if (!app) { const s = sec("Mettre l'appli sur ton écran d'accueil"); list(s, droid ? ["Ouvre le menu ⋮ de Chrome", "Touche « Ajouter à l'écran d'accueil »"] : ["Ouvre cette page dans Safari", "Touche le bouton Partager", "Choisis « Sur l'écran d'accueil »"]); }
  { const s = sec("Être au courant tout de suite");
    if (!("PushManager" in window) || !("Notification" in window)) s.append(el("p", "", ios ? "Ajoute d'abord l'appli à ton écran d'accueil, ouvre-la depuis là, puis reviens ici." : "Ce navigateur ne gère pas les notifications."));
    else { s.append(el("p", "", `Une notification quand ${st.other} t'écrit.`)); const n = btn("sub", Notification.permission === "granted" ? "Réactiver les notifications" : "Activer les notifications", async () => { n.disabled = true; try { await subscribe(); toast("C'est activé."); n.textContent = "Notifications activées"; } catch (e) { n.disabled = false; toast(Notification.permission === "denied" ? "Elles sont bloquées dans les réglages du téléphone." : "Ça n'a pas marché. Réessaie."); } }); s.append(n); } }
  { const s = sec(`Le widget de ${st.other}`), w = el("div", "wg"), t = st.theirs; w.append(pic(t?.art || "the")); const x = el("div"); x.append(el("small", "", st.other), el("br"), el("b", "", t?.word || (t ? "À ouvrir" : "Ça infuse"))); w.append(x); s.append(w);
    if (droid) s.append(el("p", "", "Le widget marche sur iPhone. Sur Android, l'icône et les notifications font le travail."));
    else {
      s.append(el("p", "", "Dès que tu as ouvert son mot du jour, il s'affiche sur ton écran d'accueil."));
      const c = btn("main", "Copier le code du widget", async () => { try { await navigator.clipboard.writeText(script()); toast("Code copié."); } catch { const a = el("textarea"); a.value = script(); a.rows = 5; a.readOnly = true; a.setAttribute("aria-label", "Code du widget"); c.after(a); a.select(); toast("Copie le code juste en dessous."); } }); s.append(c);
      list(s, ["Installe l'app gratuite Scriptable depuis l'App Store", "Ouvre-la, touche +, colle le code, puis Done", "Sur l'écran d'accueil, appui long, puis ajoute un widget Scriptable", "Appui long sur le widget, Modifier, et choisis le script"]);
      s.append(el("p", "", "Ce code contient ta clé perso : garde-le pour toi."));
    } }
  { const s = sec("Ton prénom"), f = el("form"), i = el("input"); f.id = "nameform"; i.value = st.me; i.maxLength = 20; i.setAttribute("aria-label", "Ton prénom"); const k = el("button", "sub", "Enregistrer"); f.append(i, k); f.onsubmit = async (e) => { e.preventDefault(); try { await api("name", { name: i.value }); await refresh(); toast("C'est noté."); } catch (x) { fail(x); } }; s.append(f); }
  $("#settings").showModal(); $("#settings").scrollTop = 0;
}
async function subscribe() {
  if (await Notification.requestPermission() !== "granted") throw 0;
  const r = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(st.vapid.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const s = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  await api("sub", { endpoint: s.endpoint });
}
$("#gear").onclick = settings;

function go(v) {
  view = v; for (const x of ["jour", "mots", "armoire"]) $("#v-" + x).hidden = x !== v;
  document.querySelectorAll("nav button").forEach((b) => b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  scrollTo(0, 0); if (v === "mots") drawThread(); if (v === "armoire") { month = st.today.slice(0, 7); drawCabinet(); } badge();
}
document.querySelectorAll("nav button").forEach((b, i) => { b.querySelector(".ic").innerHTML = art(["pivoine", "papillon", "lanterne"][i]); b.onclick = () => st && go(b.dataset.v); });

async function refresh() {
  const n = await api("state"); if (busy && st?.theirs?.sealed) return; st = n;
  const ch = (k, v) => { v = JSON.stringify(v); if (sig[k] === v) return false; sig[k] = v; return true; };
  if (ch("c", [st.theirs, st.other])) drawCounter(); if (ch("m", [st.mine, st.next, st.other])) drawMine(); if (ch("t", [st.msgs, st.other])) drawThread();
  const was = $("#scene").classList.contains("here"); $("#scene").classList.toggle("here", st.here); if (st.here && !was) say(`${st.other} est là en ce moment.`);
  $("#presence").textContent = st.here ? `Vous êtes là tous les deux.` : `Un parapluie, deux prénoms.`; $("#umb").classList.toggle("both", st.here); $("#na").textContent = st.me; $("#nb").textContent = st.other; badge();
}
function lost(t, p) { const d = el("div", "lost"); d.append(pic("chat"), el("h1", "", t), el("p", "", p)); $("#app").replaceChildren(d); }
$("#umbart").innerHTML = share;
const doors = $("#doors"); $("#doorseal").innerHTML = seal;
const opendoors = () => { doors.classList.add("go"); setTimeout(() => doors.classList.add("off"), calm ? 30 : 1900); };
(async () => {
  if (!KEY) { lost("L'armoire est fermée", "Il te faut ton lien à toi pour entrer."); return opendoors(); }
  const h = new Date().getHours(); $("#scene").innerHTML = scene(h >= 19 || h < 7);
  const c = $(".cat"); c.onclick = () => st && pet(); c.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pet(); } };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").then(() => caches.open("cle")).then((k) => k.put("/cle", new Response(KEY))).catch(() => {});
  for (;;) { try { await refresh(); break; } catch (e) { if (e.status === 401) { lost("Ce lien n'ouvre rien", "Vérifie que tu l'as copié en entier."); return opendoors(); } toast("Pas de connexion, je réessaie."); await new Promise((r) => setTimeout(r, 4000)); } }
  try { await document.fonts.ready; } catch {}
  opendoors(); setTimeout(() => { greet(); shower(22); }, calm ? 50 : 1100);
  setInterval(() => { if (!document.hidden && !busy) refresh().catch(() => {}); }, 6000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { refresh().catch(() => {}); navigator.serviceWorker?.ready.then((r) => r.getNotifications()).then((n) => n.forEach((x) => x.close())).catch(() => {}); } });
})();
