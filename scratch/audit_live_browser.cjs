const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function runAudit() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_full_audit_' + Date.now());
  const port = 9460;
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
  let currentLabel = 'init';
  const apiErrors = [];
  const consoleErrors = [];
  const pageErrors = [];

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
        apiErrors.push({ route: currentLabel, status, url });
      }
    }
    if (d.method === 'Runtime.exceptionThrown') {
      const desc = d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text || 'Exception';
      consoleErrors.push({ route: currentLabel, type: 'exception', desc: desc.slice(0, 220) });
    }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      const msg = d.params.args?.map(a => a.value || a.description).join(' ') || 'console.error';
      if (!msg.includes('status of 40')) {
        consoleErrors.push({ route: currentLabel, type: 'console.error', desc: msg.slice(0, 220) });
      }
    }
    if (d.id && cbs.has(d.id)) { const { resolve } = cbs.get(d.id); cbs.delete(d.id); resolve(d.result); }
  };

  await new Promise(r => ws.onopen = r);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  // 1. Login to Web Admin as Superadmin via UI /login
  currentLabel = '/login (Superadmin)';
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  for (let i = 0; i < 25; i++) {
    await sleep(400);
    const r = await send('Runtime.evaluate', { expression: `!!document.querySelector('form input')` });
    if (r.result?.value) break;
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
  await sleep(150);
  await send('Runtime.evaluate', { expression: `document.querySelector('form button[type="submit"]')?.click()` });
  for (let i = 0; i < 30; i++) {
    await sleep(400);
    const r = await send('Runtime.evaluate', { expression: `window.location.pathname !== '/login'` });
    if (r.result?.value) break;
  }
  await sleep(1000);

  const adminRoutes = [
    '/dashboard',
    '/customers',
    '/customers/submissions',
    '/complaints',
    '/complaints/new',
    '/psb',
    '/psb/1',
    '/psb/create',
    '/work-orders',
    '/network/map',
    '/network/olt',
    '/network/odc',
    '/network/odp',
    '/network/cable',
    '/network/bras',
    '/network/approvals',
    '/attendance/today',
    '/attendance/history',
    '/attendance/recap',
    '/attendance/offices',
    '/teams',
    '/kpi',
    '/kpi/ratings',
    '/kpi/settings',
    '/catalog',
    '/reports',
    '/access/users',
    '/access/roles',
    '/access/matrix',
    '/access/devices',
    '/access/history',
    '/settings/system',
    '/settings/sla',
    '/settings/complaint-types',
    '/settings/offices',
    '/settings/holidays',
    '/settings/2fa',
    '/settings/numbering',
    '/settings/qa-mapping',
    '/settings/dispatch',
    '/settings/activity-log',
    '/settings',
    '/maintenance'
  ];

  const routeResults = [];
  for (const r of adminRoutes) {
    currentLabel = r;
    await send('Runtime.evaluate', { expression: `window.history.pushState({}, '', ${JSON.stringify(r)}); window.dispatchEvent(new PopStateEvent('popstate'));` });
    await sleep(900);
    const check = await send('Runtime.evaluate', {
      expression: `(() => {
        const txt = document.body.innerText || '';
        const hasBoundary = txt.includes('Terjadi kesalahan pada aplikasi') || txt.includes('Something went wrong') || txt.includes('ErrorBoundary');
        const is404 = txt.includes('Halaman Tidak Ditemukan') || window.location.pathname === '/404';
        const is403 = txt.includes('Akses Ditolak') || window.location.pathname === '/403';
        return { path: window.location.pathname, len: txt.trim().length, hasBoundary, is404, is403, sample: txt.trim().slice(0, 110).replace(/\\s+/g, ' ') };
      })()`,
      returnByValue: true
    });
    routeResults.push({ route: r, ...check.result?.value });
  }

  console.log(JSON.stringify({
    routeResults: routeResults.filter(x => x.hasBoundary || x.is404 || x.is403 || x.len < 30 || x.route === '/psb/1'),
    totalRoutesChecked: routeResults.length,
    apiErrors,
    consoleErrors,
  }, null, 2));

  ws.close();
  chrome.kill();
}

runAudit().catch(e => { console.error(e); process.exit(1); });
