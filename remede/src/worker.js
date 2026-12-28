// Petit remède : un mot par jour entre deux personnes.
// Chacun a son lien secret /m/<clé> ; seule l'empreinte de la clé est en base.
import FILES from "./files.gen.js";

const ARTS = ["pivoine", "prunier", "lune", "fraise", "the", "ginseng", "papillon", "chat", "dango", "lanterne", "parapluie", "chocolat"];
const REACTS = ["fondu", "encore", "soigne", "bisou"];
const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
function file(req, path) {
  const f = Object.hasOwn(FILES, path) && FILES[path];
  if (!f || path === "/app.html") return new Response("Introuvable", { status: 404 });
  const tag = `"${f[1]}"`, headers = { "content-type": f[0], etag: tag, "x-content-type-options": "nosniff", "cache-control": path.startsWith("/fonts/") ? "public, max-age=31536000, immutable" : "no-cache" };
  return (req.headers.get("if-none-match") || "").includes(f[1]) ? new Response(null, { status: 304, headers }) : new Response(bytes(f[2]), { headers });
}
const enc = new TextEncoder();
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const paris = (t = Date.now()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);
const nextDay = (d) => new Date(Date.parse(d + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
const clean = (s, n) => String(s ?? "").replace(/\r/g, "").trim().slice(0, n);

async function sha(s) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// Notification sans contenu : le téléphone vient ensuite chercher le texte avec sa clé.
async function push(env, who, origin) {
  if (!env.VAPID_JWK) return;
  const { results } = await env.DB.prepare("SELECT endpoint FROM subs WHERE who=?").bind(who).all();
  if (!results.length) return;
  const jwk = JSON.parse(env.VAPID_JWK);
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  await Promise.all(results.map(async ({ endpoint }) => {
    try {
      const body = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')) + "." +
        b64(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: origin })));
      const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(body));
      const r = await fetch(endpoint, { method: "POST", headers: { TTL: "43200", Urgency: "high", Authorization: `vapid t=${body}.${b64(sig)}, k=${env.VAPID_PUBLIC}` } });
      if (r.status === 404 || r.status === 410) await env.DB.prepare("DELETE FROM subs WHERE endpoint=?").bind(endpoint).run();
      else if (!r.ok) console.log("push", r.status, await r.text());
    } catch (e) { console.log("push", String(e)); }
  }));
}

const sealed = (w, reveal) => !w ? null : w.opened || reveal ? w : { day: w.day, art: w.art, sealed: true };

async function api(req, env, ctx, url) {
  const key = req.headers.get("x-k") || "";
  if (key.length < 20) return json({ error: "clé" }, 401);
  const db = env.DB, now = Date.now(), today = paris(now), tomorrow = nextDay(today);
  const { results: ppl } = await db.prepare("SELECT * FROM people").all();
  const h = await sha(key);
  const me = ppl.find((p) => p.hash === h), other = ppl.find((p) => p.hash !== h);
  if (!me || !other) return json({ error: "clé" }, 401);
  const path = url.pathname.slice(5), post = req.method === "POST";
  const notify = () => { if (now - other.seen > 15e3) ctx.waitUntil(push(env, other.id, url.origin)); };
  const word = (day, who) => db.prepare("SELECT * FROM words WHERE day=? AND who=?").bind(day, who).first();

  if (!post) {
    if (path === "state") {
      const [theirs, mine, next, msgs, n] = await db.batch([
        db.prepare("SELECT * FROM words WHERE day=? AND who=?").bind(today, other.id),
        db.prepare("SELECT * FROM words WHERE day=? AND who=?").bind(today, me.id),
        db.prepare("SELECT * FROM words WHERE day=? AND who=?").bind(tomorrow, me.id),
        db.prepare("SELECT * FROM msgs ORDER BY id DESC LIMIT 80"),
        db.prepare("SELECT count(*) n FROM words WHERE day<=?").bind(today),
      ]);
      if (now - me.seen > 2e4) ctx.waitUntil(db.prepare("UPDATE people SET seen=? WHERE id=?").bind(now, me.id).run());
      return json({
        today, tomorrow, me: me.name, other: other.name, meId: me.id, here: now - other.seen < 45e3,
        knocked: now - me.knock < 36e5, theirs: sealed(theirs.results[0]), mine: mine.results[0] || null, next: next.results[0] || null,
        msgs: msgs.results.reverse(), total: n.results[0].n, vapid: env.VAPID_PUBLIC || null,
      });
    }
    if (path === "month") {
      const m = url.searchParams.get("m") || "";
      if (!/^\d{4}-\d\d$/.test(m)) return json({ error: "mois" }, 400);
      const { results } = await db.prepare("SELECT * FROM words WHERE day LIKE ? AND day<=?").bind(m + "-%", today).all();
      return json({ words: results.map((w) => sealed(w, w.who === me.id || w.day < today)) });
    }
    if (path === "widget") {
      const w = sealed(await word(today, other.id));
      const m = await db.prepare("SELECT text FROM msgs WHERE who=? AND at>? ORDER BY id DESC LIMIT 1").bind(other.id, now - 864e5).first();
      return json({ from: other.name, day: today, sealed: !!w?.sealed, word: w?.word || null, note: w?.note || null, art: w?.art || null, msg: m?.text || null });
    }
    if (path === "notif") {
      const w = await word(today, other.id);
      const m = await db.prepare("SELECT * FROM msgs WHERE who=? ORDER BY id DESC LIMIT 1").bind(other.id).first();
      const mine = await word(today, me.id);
      const all = [
        w && !w.opened && { at: w.at, body: `${other.name} t'a préparé ton remède du jour. Viens l'ouvrir.` },
        m && { at: m.at, body: `${other.name} : ${m.text.slice(0, 120)}` },
        other.knock && { at: other.knock, body: mine ? `${other.name} pense à toi.` : `Toc toc. ${other.name} attend ton mot du jour.` },
      ].filter((x) => x && now - x.at < 6e5).sort((a, b) => b.at - a.at);
      return json({ body: all[0]?.body || (w && !w.opened ? `${other.name} t'a préparé ton remède du jour. Viens l'ouvrir.` : `${other.name} pense à toi.`) });
    }
    return json({ error: "inconnu" }, 404);
  }

  const b = await req.json().catch(() => ({}));
  if (path === "word") {
    const day = b.day === tomorrow ? tomorrow : today;
    const w = clean(b.word, 28).replace(/\s+/g, " ");
    if (!w) return json({ error: "Il manque le mot." }, 400);
    const r = await db.prepare(`INSERT INTO words (day,who,word,note,dose,art,at) VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(day,who) DO UPDATE SET word=excluded.word,note=excluded.note,dose=excluded.dose,art=excluded.art WHERE words.opened IS NULL`)
      .bind(day, me.id, w, clean(b.note, 400), clean(b.dose, 60), ARTS.includes(b.art) ? b.art : ARTS[0], now).run();
    if (!r.meta.changes) return json({ error: `${other.name} l'a déjà ouvert, il ne peut plus changer.` }, 409);
    if (day === today) notify();
    return json({ ok: 1 });
  }
  if (path === "open") {
    await db.prepare("UPDATE words SET opened=? WHERE day=? AND who=? AND opened IS NULL").bind(now, today, other.id).run();
    return json({ theirs: await word(today, other.id) });
  }
  if (path === "react") {
    if (!REACTS.includes(b.r)) return json({ error: "sceau" }, 400);
    await db.prepare("UPDATE words SET react=? WHERE day=? AND who=? AND opened IS NOT NULL").bind(b.r, today, other.id).run();
    return json({ ok: 1 });
  }
  if (path === "msg") {
    const t = clean(b.text, 600);
    if (!t) return json({ error: "vide" }, 400);
    await db.prepare("INSERT INTO msgs (who,text,at) VALUES (?,?,?)").bind(me.id, t, now).run();
    notify();
    return json({ ok: 1 });
  }
  if (path === "knock") {
    if (now - me.knock < 36e5) return json({ error: "Tu as déjà toqué, laisse-lui un peu de temps." }, 429);
    await db.prepare("UPDATE people SET knock=? WHERE id=?").bind(now, me.id).run();
    notify();
    return json({ ok: 1 });
  }
  if (path === "name") {
    const n = clean(b.name, 20);
    if (!n) return json({ error: "Il manque ton prénom." }, 400);
    await db.prepare("UPDATE people SET name=? WHERE id=?").bind(n, me.id).run();
    return json({ ok: 1 });
  }
  if (path === "sub") {
    let u; try { u = new URL(b.endpoint); } catch { return json({ error: "adresse" }, 400); }
    // Uniquement les vrais services de notification des navigateurs.
    if (u.protocol !== "https:" || !/(^|\.)(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(u.hostname)) return json({ error: "adresse" }, 400);
    await db.prepare("INSERT INTO subs (endpoint,who) VALUES (?,?) ON CONFLICT(endpoint) DO UPDATE SET who=excluded.who").bind(u.href, me.id).run();
    return json({ ok: 1 });
  }
  return json({ error: "inconnu" }, 404);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) return api(req, env, ctx, url);
    const m = url.pathname.match(/^\/m\/([\w-]{20,64})(\/manifest\.json)?\/?$/);
    if (m && m[2]) {
      return json({
        name: "Petit remède", short_name: "Petit remède", lang: "fr", start_url: `/m/${m[1]}`, scope: "/", id: "/",
        display: "standalone", background_color: "#ffdbe5", theme_color: "#ffdbe5",
        icons: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
      });
    }
    if (m || url.pathname === "/") {
      const html = new TextDecoder().decode(bytes(FILES["/app.html"][2])).replace("<!--manifest-->", m ? `<link rel="manifest" href="/m/${m[1]}/manifest.json">` : "");
      return new Response(html, { headers: {
        "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex",
        "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
      } });
    }
    return file(req, url.pathname);
  },
  // Le matin : prévient pour les mots préparés la veille.
  async scheduled(_e, env) {
    const { results } = await env.DB.prepare("SELECT who FROM words WHERE day=? AND opened IS NULL").bind(paris()).all();
    for (const { who } of results) {
      const o = await env.DB.prepare("SELECT id FROM people WHERE id<>?").bind(who).first();
      if (o) await push(env, o.id, env.ORIGIN);
    }
  },
};
