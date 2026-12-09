// Service Worker Push Notification Handler
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'Notifikasi Fibermedia', body: event.data.text() };
    }
  }

  const title = data.title || 'Notifikasi Fibermedia Field';
  const options = {
    body: data.body || 'Ada pembaruan aktivitas operasional di aplikasi.',
    icon: data.icon || '/logo-fibermedia.png',
    badge: data.badge || '/logo-fibermedia.png',
    vibrate: [200, 100, 200, 100, 200],
    tag: data.tag || 'fibermedia-field-notification',
    renotify: true,
    data: data.data || { url: '/pwa' },
    actions: [
      { action: 'open', title: 'Buka Aplikasi' }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || '/pwa';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client && client.url.includes('/pwa')) {
          client.postMessage({ type: 'PWA_NOTIFICATION_NAVIGATE', url: targetUrl });
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
