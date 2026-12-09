const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const SCRATCH_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/scratch';
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_pwa_hdr_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9485;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=390,844',
    'about:blank'
  ]);

  let ws;
  const errors = [];
  try {
    let targets = null;
    for (let i = 0; i < 25; i++) {
      await sleep(350);
      try {
        targets = await new Promise((resolve, reject) => {
          http.get(`http://127.0.0.1:${port}/json`, res => {
            let b = ''; res.on('data', c => b += c); res.on('end', () => resolve(JSON.parse(b)));
          }).on('error', reject);
        });
        if (Array.isArray(targets) && targets[0]?.webSocketDebuggerUrl) break;
      } catch {}
    }
    if (!targets?.[0]?.webSocketDebuggerUrl) throw new Error('Chrome DevTools failed to start');

    ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    let cmdId = 1;
    const cbs = new Map();

    function send(m, p = {}) {
      return new Promise((resolve, reject) => {
        const i = cmdId++; cbs.set(i, { resolve, reject });
        ws.send(JSON.stringify({ id: i, method: m, params: p }));
      });
    }

    ws.onmessage = e => {
      const d = JSON.parse(e.data);
      if (d.method === 'Network.responseReceived' && d.params.response.status >= 500) {
        errors.push(`HTTP ${d.params.response.status} ${d.params.response.url}`);
      }
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
        errors.push(`ConsoleError: ${d.params.args?.map(a => a.value || a.description).join(' ')}`);
      }
      if (d.method === 'Runtime.exceptionThrown') {
        errors.push(`Exception: ${d.params.exceptionDetails?.exception?.description?.slice(0, 200)}`);
      }
      if (d.id && cbs.has(d.id)) {
        const { resolve } = cbs.get(d.id); cbs.delete(d.id); resolve(d.result);
      }
    };

    await new Promise(r => ws.onopen = r);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

    // Login as Teknisi via /api/login
    const loginRes = await new Promise((resolve, reject) => {
      const body = JSON.stringify({ email: 'teknisi.a1@fibermedia.test', password: 'password' });
      const req = http.request('http://localhost:8000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      }, res => {
        let b = ''; res.on('data', c => b += c); res.on('end', () => resolve(JSON.parse(b)));
      });
      req.on('error', reject);
      req.write(body);
      req.end();
    });
    const authPayload = loginRes?.data || loginRes;
    if (!authPayload?.token) throw new Error('Teknisi login failed: ' + JSON.stringify(loginRes));

    await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
    await sleep(600);
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem('fmp_field_token', ${JSON.stringify(authPayload.token)});
        localStorage.setItem('fmp_field_user', JSON.stringify(${JSON.stringify({ ...authPayload.user, role: 'teknisi' })}));
        localStorage.setItem('fmp_field_last_activity_at', '${Date.now()}');
      `
    });
    await send('Page.navigate', { url: 'http://localhost:8000/pwa' });

    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const ready = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('header') && document.querySelector('button[aria-label="Menu Pengguna PWA"]'))`,
        returnByValue: true
      });
      if (ready?.result?.value) break;
    }
    await sleep(500);

    // Check header rects (no overlap between LAPANGAN badge and Pasang button)
    const headerGeom = await send('Runtime.evaluate', {
      expression: `(() => {
        const badge = Array.from(document.querySelectorAll('header span')).find(s => s.textContent?.trim() === 'LAPANGAN');
        const installBtn = Array.from(document.querySelectorAll('header button')).find(b => b.innerText.includes('Pasang'));
        const userBtn = document.querySelector('button[aria-label="Menu Pengguna PWA"]');
        const bRect = badge?.getBoundingClientRect();
        const iRect = installBtn?.getBoundingClientRect();
        const uRect = userBtn?.getBoundingClientRect();
        return {
          badgeRect: bRect ? { left: bRect.left, right: bRect.right, width: bRect.width } : null,
          installRect: iRect ? { left: iRect.left, right: iRect.right, width: iRect.width } : null,
          userRect: uRect ? { left: uRect.left, right: uRect.right, width: uRect.width } : null,
          overlapBadgeInstall: Boolean(bRect && iRect && bRect.right > iRect.left + 1),
          overflowRight: Boolean(uRect && uRect.right > window.innerWidth + 1),
        };
      })()`,
      returnByValue: true
    });
    console.log('MOBILE HEADER GEOM (390px):', JSON.stringify(headerGeom.result.value));
    if (headerGeom.result.value.overlapBadgeInstall) throw new Error('LAPANGAN badge overlaps Pasang button!');
    if (headerGeom.result.value.overflowRight) throw new Error('Header overflows right edge at 390px!');

    // Open Account / Role Menu
    await send('Runtime.evaluate', {
      expression: `document.querySelector('button[aria-label="Menu Pengguna PWA"]')?.click()`
    });
    await sleep(400);

    const menuGeom = await send('Runtime.evaluate', {
      expression: `(() => {
        const menu = Array.from(document.querySelectorAll('header div')).filter(d => d.innerText?.includes('Keluar Akun PWA') && getComputedStyle(d).position === 'absolute').pop();
        const r = menu?.getBoundingClientRect();
        return {
          visible: Boolean(r && r.height > 200 && r.width > 200),
          top: r?.top, bottom: r?.bottom, left: r?.left, right: r?.right, height: r?.height,
        };
      })()`,
      returnByValue: true
    });
    console.log('ACCOUNT MENU GEOM:', JSON.stringify(menuGeom.result.value));
    if (!menuGeom.result.value.visible) throw new Error('Account menu not visible or clipped!');

    const shotDark = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'pwa_header_menu_dark_mobile.png'), Buffer.from(shotDark.data, 'base64'));

    // Switch to Day mode inside menu
    await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('header button')).find(b => b.innerText.includes('Mode Terang'))?.click()`
    });
    await sleep(400);
    const shotLight = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'pwa_header_menu_light_mobile.png'), Buffer.from(shotLight.data, 'base64'));

    console.log('ERRORS:', JSON.stringify(errors));
    if (errors.length > 0) throw new Error('Console/HTTP errors: ' + JSON.stringify(errors));
    console.log('ALL PWA MOBILE HEADER CHECKS PASSED!');
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill('SIGKILL'); } catch {}
  }
}

run().catch(e => { console.error(e); process.exit(1); });
