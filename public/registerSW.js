if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(function(registrations) {
    for (var i = 0; i < registrations.length; i++) {
      if (!registrations[i].scope.includes('/pwa/')) {
        registrations[i].unregister();
      }
    }
  });
}
if ('caches' in window) {
  caches.keys().then(function(names) {
    for (var i = 0; i < names.length; i++) {
      if (!names[i].startsWith('fm-pwa')) {
        caches.delete(names[i]);
      }
    }
  });
}