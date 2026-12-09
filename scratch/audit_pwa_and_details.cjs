const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function auditPwaAndDetails() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_pwa_audit_' + Date.now());
  const port = 9465;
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
  let ctx = 'init';
  const apiErrors = [];
  const consoleErrors = [];

  function send(m, p = {}) {
    return new Promise((resolve, reject) => {
      const i = cmdId++; cbs.set(i, { resolve, reject });
      ws.send(JSON.stringify({ id: i, method: m, params: p }));
    });
  }

  ws.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.method === 'Network.responseReceived') {
      const { url, status } = d.params.response;
      if (status >= 400 && url.includes('/api/')) {
        apiErrors.push({ ctx, status, url });
      }
    }
    if (d.method === 'Runtime.exceptionThrown') {
      const desc = d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text || 'Exception';
      consoleErrors.push({ ctx, type: 'exception', desc: desc.slice(0, 220) });
    }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      const msg = d.params.args?.map(a => a.value || a.description).join(' ') || 'console.error';
      if (!msg.includes('status of 40')) {
        consoleErrors.push({ ctx, type: 'console.error', desc: msg.slice(0, 220) });
      }
    }
    if (d.id && cbs.has(d.id)) { const { resolve } = cbs.get(d.id); cbs.delete(d.id); resolve(d.result); }
  };

  await new Promise(r => ws.onopen = r);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  // 1. Check Admin Detail pages (login superadmin first)
  ctx = 'admin-login';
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
  await sleep(800);

  for (const r of ['/customers/1', '/complaints/1', '/work-orders/1', '/access/users/9']) {
    ctx = `admin ${r}`;
    await send('Runtime.evaluate', { expression: `window.history.pushState({}, '', ${JSON.stringify(r)}); window.dispatchEvent(new PopStateEvent('popstate'));` });
    await sleep(1200);
  }

  // Click tabs inside /psb/1 including Tab 5 history!
  ctx = 'admin /psb/1 tabs';
  await send('Runtime.evaluate', { expression: `window.history.pushState({}, '', '/psb/1'); window.dispatchEvent(new PopStateEvent('popstate'));` });
  await sleep(1200);
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btns = Array.from(document.querySelectorAll('button')).filter(b => b.innerText.includes('Riwayat') || b.innerText.includes('Lini Masa') || b.innerText.includes('History'));
      btns.forEach(b => b.click());
    })()`
  });
  await sleep(800);

  // 2. Check PWA across Teknisi, Sales, Collector, QA
  for (const acc of [
    { email: 'teknisi.c1@fibermedia.test', role: 'Teknisi' },
    { email: 'sales@example.com', role: 'Sales' },
    { email: 'collector@example.com', role: 'Collector' },
    { email: 'qa@example.com', role: 'QA' },
  ]) {
    ctx = `pwa-login ${acc.role}`;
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
        setter.call(inputs[0], ${JSON.stringify(acc.email)});
        inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
        setter.call(inputs[1], 'password');
        inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
      })()`
    });
    await sleep(150);
    await send('Runtime.evaluate', { expression: `document.querySelector('form button[type="submit"]')?.click()` });
    for (let i = 0; i < 25; i++) {
      await sleep(400);
      const ok = await send('Runtime.evaluate', { expression: `!document.body.innerText.includes('Masuk ke Akun') && document.body.innerText.includes('Beranda')` });
      if (ok.result?.value) break;
    }
    await sleep(1200);

    // Click each bottom nav tab
    const tabCount = await send('Runtime.evaluate', { expression: `document.querySelectorAll('nav button').length`, returnByValue: true });
    const count = tabCount.result?.value || 0;
    for (let t = 0; t < count; t++) {
      ctx = `pwa ${acc.role} tab#${t}`;
      await send('Runtime.evaluate', { expression: `document.querySelectorAll('nav button')[${t}]?.click()` });
      await sleep(900);
    }
  }

  console.log(JSON.stringify({ apiErrors, consoleErrors }, null, 2));
  ws.close();
  chrome.kill();
}

auditPwaAndDetails().catch(e => { console.error(e); process.exit(1); });
