const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const ARTIFACT_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';
async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function verifyRealDetails() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_real_details_' + Date.now());
  const port = 9475;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + tmpDir, '--window-size=1366,850', 'about:blank'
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
    if (d.method === 'Network.responseReceived' && d.params.response.status >= 400 && d.params.response.url.includes('/api/')) {
      errors.push(`HTTP ${d.params.response.status} ${d.params.response.url}`);
    }
    if (d.method === 'Runtime.exceptionThrown') {
      errors.push(`Exception: ${d.params.exceptionDetails?.exception?.description?.slice(0, 180)}`);
    }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      errors.push(`console.error: ${d.params.args?.map(a => a.value || a.description).join(' ').slice(0, 180)}`);
    }
    if (d.id && cbs.has(d.id)) { const { resolve } = cbs.get(d.id); cbs.delete(d.id); resolve(d.result); }
  };
  await new Promise(r => ws.onopen = r);
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');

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
    if ((await send('Runtime.evaluate', { expression: `window.location.pathname === '/dashboard'` })).result?.value) break;
  }
  await sleep(1200);

  // Check /settings/activity-log
  await send('Page.navigate', { url: 'http://localhost:8000/settings/activity-log' });
  for (let i = 0; i < 20; i++) {
    await sleep(400);
    const ok = await send('Runtime.evaluate', { expression: `document.body.innerText.includes('Log Audit Perubahan Sistem')` });
    if (ok.result?.value) break;
  }
  await sleep(800);
  await send('Runtime.evaluate', { expression: `document.documentElement.classList.remove('dark')` });
  await sleep(250);
  const auditLight = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_audit_logs_light.png'), Buffer.from(auditLight.data, 'base64'));

  // Check /psb/3 + Tab 5 Riwayat Log
  await send('Page.navigate', { url: 'http://localhost:8000/psb/3' });
  for (let i = 0; i < 20; i++) {
    await sleep(400);
    const ok = await send('Runtime.evaluate', { expression: `document.body.innerText.includes('Riwayat Log')` });
    if (ok.result?.value) break;
  }
  await sleep(500);
  await send('Runtime.evaluate', {
    expression: `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Riwayat Log'))?.click()`
  });
  await sleep(700);
  await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark')` });
  await sleep(250);
  const psbDark = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_psb3_history_dark.png'), Buffer.from(psbDark.data, 'base64'));
  const psbText = (await send('Runtime.evaluate', { expression: `document.body.innerText.slice(0, 500)`, returnByValue: true })).result?.value;

  // Check /work-orders/2 and /kpi
  await send('Page.navigate', { url: 'http://localhost:8000/work-orders/2' });
  await sleep(1500);
  await send('Page.navigate', { url: 'http://localhost:8000/kpi' });
  await sleep(1800);

  console.log(JSON.stringify({ errors, psbTextSample: psbText }, null, 2));
  ws.close(); chrome.kill();
}
verifyRealDetails().catch(e => { console.error(e); process.exit(1); });
