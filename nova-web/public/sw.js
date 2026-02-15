const CACHE_NAME = "koto-v8";
const PRECACHE = ["/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", () => {});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const chatId = e.notification.data && e.notification.data.chatId;
  const url = chatId ? "/chat/" + chatId : "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(self.location.origin)) {
          client.focus();
          client.postMessage({ type: "notification-click", chatId: chatId });
          return;
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
