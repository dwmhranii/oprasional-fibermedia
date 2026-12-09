const fs = require('fs');
const path = require('path');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (
      entry.name === 'index.php' ||
      entry.name === '.htaccess' ||
      entry.name === 'storage' ||
      entry.name === 'pwa'
    ) {
      continue;
    }

    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      try {
        fs.copyFileSync(srcPath, destPath);
      } catch (err) {
        if (err.code === 'EPIPE' || err.code === 'EBUSY' || err.code === 'EPERM') {
          console.warn(`[copy-dist] Warning: Skipped locked file ${destPath} (${err.code})`);
        } else {
          throw err;
        }
      }
    }
  }
}

function cleanOrphanedAssets(distAssetsDir, publicAssetsDir) {
  if (!fs.existsSync(distAssetsDir) || !fs.existsSync(publicAssetsDir)) return;
  const distFiles = new Set(fs.readdirSync(distAssetsDir));
  const publicFiles = fs.readdirSync(publicAssetsDir);
  let cleaned = 0;
  for (const file of publicFiles) {
    if (!distFiles.has(file)) {
      try {
        fs.unlinkSync(path.join(publicAssetsDir, file));
        cleaned++;
      } catch (e) {
        // ignore locked files
      }
    }
  }
  if (cleaned > 0) {
    console.log(`✓ Cleaned ${cleaned} orphaned old assets from public/assets directory.`);
  }
}

try {
  cleanOrphanedAssets(path.join('dist', 'assets'), path.join('public', 'assets'));
  copyDirRecursive('dist', 'public');

  // Pastikan direktori fisik public/pwa tidak ada di disk agar PHP built-in web server (artisan serve)
  // maupun Apache/Nginx tidak memperlakukan /pwa sebagai physical directory / sub-application.
  // Jalur /pwa dan /pwa/* sepenuhnya ditangani oleh Laravel router di routes/web.php.
  const pwaDir = path.join('public', 'pwa');
  if (fs.existsSync(pwaDir)) {
    try {
      fs.rmSync(pwaDir, { recursive: true, force: true });
    } catch (e) {
      console.warn('[copy-dist] Warning: Could not remove public/pwa directory:', e.message);
    }
  }

  // Root sw.js must self-destruct to ensure admin SPA at / is never intercepted
  const rootSwKiller = `// Self-destruct root-scoped service worker to prevent intercepting admin SPA routes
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
`;
  fs.writeFileSync(path.join('public', 'sw.js'), rootSwKiller, 'utf8');

  console.log('✓ Successfully copied dist assets to public directory.');
} catch (e) {
  console.error('Error during copy-dist:', e);
  process.exit(1);
}

