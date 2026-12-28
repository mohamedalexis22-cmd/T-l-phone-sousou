const key = async () => { const r = await (await caches.open("cle")).match("/cle"); return r ? r.text() : ""; };
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => e.waitUntil((async () => {
  let body = "Quelque chose t'attend.";
  try { body = (await (await fetch("/api/notif", { headers: { "x-k": await key() } })).json()).body || body; } catch {}
  await self.registration.showNotification("Petit remède", { body, icon: "/icon-512.png", tag: "remede", renotify: true });
})()));
self.addEventListener("notificationclick", (e) => { e.notification.close(); e.waitUntil((async () => {
  const w = await self.clients.matchAll({ type: "window" }); if (w[0]) return w[0].focus();
  return self.clients.openWindow("/m/" + await key());
})()); });
