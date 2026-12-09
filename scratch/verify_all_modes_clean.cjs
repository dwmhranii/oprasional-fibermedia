const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const ARTIFACT_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';
async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function runVisualModes() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_modes_' + Date.now());
  const port = 9470;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,850',
    'about:blank'
  ]);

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

  const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
  let cmdId = 1;
  const cbs = new Map();
  const errors = [];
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
    if (d.method === 'Runtime.exceptionThrown') {
      errors.push(`Exception: ${d.params.exceptionDetails?.exception?.description?.slice(0, 150)}`);
    }
    if (d.id && cbs.has(d.id)) { const { resolve } = cbs.get(d.id); cbs.delete(d.id); resolve(d.result); }
  };

  await new Promise(r => ws.onopen = r);
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');

  // Admin Login -> Dashboard Dark & Light + /settings/activity-log + /kpi
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  for (let i = 0; i < 20; i++) {
    await sleep(400);
    if ((await send('Runtime.evaluate', { expression: `!!document.querySelector('form input')` })).result?.value) break;
  }
  await send('Runtime.evaluate', {
    expression: `(() => {
      const inputs = Array.from(document.querySelectorAll('form input'));
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inputs[0], 'superadmin@example.com');
      inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(inputs[1], 'password');
      inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    })()`
  });
  await sleep(100);
  await send('Runtime.evaluate', { expression: `document.querySelector('form button[type="submit"]')?.click()` });
  for (let i = 0; i < 25; i++) {
    await sleep(400);
    if ((await send('Runtime.evaluate', { expression: `window.location.pathname !== '/login'` })).result?.value) break;
  }
  await sleep(900);

  // Admin Desktop Light & Dark on /settings/activity-log
  await send('Runtime.evaluate', { expression: `window.history.pushState({}, '', '/settings/activity-log'); window.dispatchEvent(new PopStateEvent('popstate'));` });
  await sleep(1000);
  await send('Runtime.evaluate', { expression: `document.documentElement.classList.remove('dark');` });
  await sleep(300);
  const admLight = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_system_admin_light.png'), Buffer.from(admLight.data, 'base64'));

  await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark');` });
  await sleep(300);
  const admDark = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_system_admin_dark.png'), Buffer.from(admDark.data, 'base64'));

  // PWA Teknisi Mobile Light & Dark (Profil tab with KPI fix!)
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Runtime.evaluate', { expression: `localStorage.clear(); sessionStorage.clear();` });
  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  for (let i = 0; i < 20; i++) {
    await sleep(400);
    if ((await send('Runtime.evaluate', { expression: `document.body.innerText.includes('Masuk ke Akun')` })).result?.value) break;
  }
  await send('Runtime.evaluate', {
    expression: `(() => {
      const inputs = Array.from(document.querySelectorAll('form input'));
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inputs[0], 'teknisi.c1@fibermedia.test');
      inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(inputs[1], 'password');
      inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    })()`
  });
  await sleep(100);
  await send('Runtime.evaluate', { expression: `document.querySelector('form button[type="submit"]')?.click()` });
  for (let i = 0; i < 25; i++) {
    await sleep(400);
    if ((await send('Runtime.evaluate', { expression: `document.body.innerText.includes('Beranda') && !document.body.innerText.includes('Masuk ke Akun')` })).result?.value) break;
  }
  await sleep(900);
  await send('Runtime.evaluate', { expression: `Array.from(document.querySelectorAll('nav button')).find(b => b.innerText.includes('Profil'))?.click()` });
  await sleep(700);

  const pwaMobDark = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_system_pwa_mobile_dark.png'), Buffer.from(pwaMobDark.data, 'base64'));

  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('header button')).find(b => b.getAttribute('title')?.toLowerCase().includes('mode') || b.innerHTML.includes('lucide-sun') || b.innerHTML.includes('lucide-moon'));
      if (btn) btn.click();
    })()`
  });
  await sleep(400);
  const pwaMobLight = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_system_pwa_mobile_light.png'), Buffer.from(pwaMobLight.data, 'base64'));

  console.log(JSON.stringify({ errors }, null, 2));
  ws.close();
  chrome.kill();
}

runVisualModes().catch(e => { console.error(e); process.exit(1); });
