const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const SCRATCH_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/scratch';
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_wo_tabs_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9475;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,850',
    'about:blank'
  ]);

  let ws;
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
    const errors = [];
    const requests = [];

    function send(m, p = {}) {
      return new Promise((resolve, reject) => {
        const i = cmdId++; cbs.set(i, { resolve, reject });
        ws.send(JSON.stringify({ id: i, method: m, params: p }));
      });
    }

    ws.onmessage = e => {
      const d = JSON.parse(e.data);
      if (d.method === 'Network.requestWillBeSent' && d.params.request.url.includes('/api/work-orders')) {
        requests.push(d.params.request.url);
      }
      if (d.method === 'Network.responseReceived' && d.params.response.status >= 400) {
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

    // Login as superadmin
    await send('Page.navigate', { url: 'http://localhost:8000/login' });
    for (let i = 0; i < 25; i++) {
      await sleep(300);
      const hasInput = await send('Runtime.evaluate', { expression: `!!document.querySelector('form input')`, returnByValue: true });
      if (hasInput?.result?.value) break;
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
    for (let i = 0; i < 30; i++) {
      await sleep(400);
      const loggedIn = await send('Runtime.evaluate', { expression: `window.location.pathname !== '/login'`, returnByValue: true });
      if (loggedIn?.result?.value) break;
    }

    await send('Page.navigate', { url: 'http://localhost:8000/work-orders' });
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      const ready = await send('Runtime.evaluate', {
        expression: `(() => ({ path: window.location.pathname, loading: document.body.innerText.includes('Memuat antrean'), rows: document.querySelectorAll('tbody tr').length, body: document.body.innerText.slice(0, 200) }))()`,
        returnByValue: true
      });
      const st = ready?.result?.value;
      if (st && !st.loading && st.path === '/work-orders' && st.rows > 0) break;
      if (i === 39) console.log('WAIT TIMEOUT STATE:', JSON.stringify(st));
    }
    await sleep(600);

    const allTabRows = await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('tbody tr')).map(r => r.innerText.replace(/\\s+/g, ' ').trim())`,
      returnByValue: true
    });
    console.log('ALL TAB ROW COUNT:', allTabRows.result.value.length);

    // Ensure Light mode first
    await send('Runtime.evaluate', {
      expression: `document.documentElement.classList.remove('dark')`
    });

    // Click "Perlu Ditinjau" tab button
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const reviewBtn = btns.find(b => b.innerText.includes('Perlu Ditinjau'));
        reviewBtn?.click();
      })()`
    });
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const loaded = await send('Runtime.evaluate', {
        expression: `!document.body.innerText.includes('Memuat antrean') && document.querySelectorAll('tbody tr').length > 0`,
        returnByValue: true
      });
      if (loaded?.result?.value) break;
    }
    await sleep(400);

    const reviewState = await send('Runtime.evaluate', {
      expression: `JSON.stringify({
        rows: Array.from(document.querySelectorAll('tbody tr')).map(r => r.innerText.replace(/\\s+/g, ' ').trim()),
        tabTexts: Array.from(document.querySelectorAll('button')).filter(b => ['Semua','Belum Ditugaskan','Dikerjakan','Perlu Ditinjau','Selesai'].some(t => b.innerText.includes(t))).map(b => b.innerText.replace(/\\s+/g, ' ').trim()),
        isDark: document.documentElement.classList.contains('dark')
      })`,
      returnByValue: true
    });
    const parsedReview = JSON.parse(reviewState.result.value);
    console.log('NEEDS REVIEW STATE (Light Desktop):', JSON.stringify(parsedReview, null, 2));

    const shotLight = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'wo_needs_review_light_desktop.png'), Buffer.from(shotLight.data, 'base64'));

    // Assert strictly only review-ready ticket (COMP-20261122-0001) appears and unfinished tickets do NOT appear
    if (parsedReview.rows.length !== 1 || !parsedReview.rows[0].includes('COMP-20261122-0001')) {
      throw new Error('Perlu Ditinjau tab expected only COMP-20261122-0001, got: ' + JSON.stringify(parsedReview.rows));
    }

    // Switch to Dark Mode + test "Dikerjakan" tab
    await send('Runtime.evaluate', {
      expression: `(() => {
        document.documentElement.classList.add('dark');
        const btns = Array.from(document.querySelectorAll('button'));
        const progBtn = btns.find(b => b.innerText.includes('Dikerjakan'));
        progBtn?.click();
      })()`
    });
    await sleep(1000);
    const progState = await send('Runtime.evaluate', {
      expression: `JSON.stringify({
        rows: Array.from(document.querySelectorAll('tbody tr')).map(r => r.innerText.replace(/\\s+/g, ' ').trim()),
        isDark: document.documentElement.classList.contains('dark')
      })`,
      returnByValue: true
    });
    const parsedProg = JSON.parse(progState.result.value);
    console.log('IN PROGRESS STATE (Dark Desktop):', JSON.stringify(parsedProg, null, 2));
    if (parsedProg.rows.some(r => r.includes('COMP-20261122-0001'))) {
      throw new Error('Dikerjakan tab should NOT include COMP-20261122-0001');
    }

    // Click "Perlu Ditinjau" StatCard (div cursor-pointer) in Dark mode
    await send('Runtime.evaluate', {
      expression: `(() => {
        const cards = Array.from(document.querySelectorAll('div.cursor-pointer'));
        const reviewCard = cards.find(c => c.innerText.includes('Perlu Ditinjau') && c.innerText.includes('Selesai lolos QA'));
        reviewCard?.click();
      })()`
    });
    await sleep(1000);

    const shotDark = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'wo_needs_review_dark_desktop.png'), Buffer.from(shotDark.data, 'base64'));

    // Mobile viewport check (390x844) in Dark mode then Light mode
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await sleep(600);
    const shotMobileDark = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'wo_needs_review_dark_mobile.png'), Buffer.from(shotMobileDark.data, 'base64'));

    await send('Runtime.evaluate', { expression: `document.documentElement.classList.remove('dark')` });
    await sleep(400);
    const shotMobileLight = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'wo_needs_review_light_mobile.png'), Buffer.from(shotMobileLight.data, 'base64'));

    console.log('API WORK-ORDER REQUESTS:', JSON.stringify(requests));
    console.log('ERRORS:', JSON.stringify(errors));
    if (!requests.some(u => u.includes('tab=needs_review'))) {
      throw new Error('Expected /api/work-orders?tab=needs_review request, got: ' + JSON.stringify(requests));
    }
    if (errors.length > 0) {
      throw new Error('Console/HTTP errors found: ' + JSON.stringify(errors));
    }
    console.log('ALL BROWSER CHECKS PASSED!');
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill('SIGKILL'); } catch {}
  }
}

run().catch(e => { console.error(e); process.exit(1); });
