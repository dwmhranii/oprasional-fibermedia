// Self-destruct root-scoped service worker to prevent intercepting admin SPA routes
self.addEventListener('install', function() {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    self.registration.unregister().then(function() {
      return caches.keys();
    }).then(function(keys) {
      return Promise.all(
        keys.map(function(key) {
          if (!key.startsWith('fm-pwa-')) {
            return caches.delete(key);
          }
        })
      );
    }).then(function() {
      return self.clients.matchAll({ type: 'window' });
    }).then(function(clients) {
      clients.forEach(function(client) {
        if (!client.url.includes('/pwa/')) {
          client.navigate(client.url);
        }
      });
    })
  );
});
