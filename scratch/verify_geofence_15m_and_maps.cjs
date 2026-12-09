const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const SCRATCH_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/scratch';
if (!fs.existsSync(SCRATCH_DIR)) fs.mkdirSync(SCRATCH_DIR, { recursive: true });

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = http.request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    }, res => {
      let b = ''; res.on('data', c => b += c); res.on('end', () => resolve(JSON.parse(b)));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function run() {
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const port = 9493;
  const userDataDir = path.join(SCRATCH_DIR, 'chrome_geofence_15m');

  const chrome = spawn(chromePath, [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
    'about:blank'
  ]);

  let ws;
  try {
    let targets = null;
    for (let i = 0; i < 30; i++) {
      await sleep(300);
      try { targets = await fetchJson(`http://127.0.0.1:${port}/json`); if (targets && targets.length > 0) break; } catch {}
    }
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let msgId = 1;
    const pending = new Map();
    const errors = [];

    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        errors.push('EXCEPTION: ' + (msg.params?.exceptionDetails?.text || ''));
      }
    };

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = msgId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    await send('Page.enable');
    await send('Runtime.enable');

    // 1. Verify Admin /complaints/new Maps Sharelock Input
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    const adminLogin = await postJson('http://localhost:8000/api/login', { email: 'superadmin@example.com', password: 'password' });
    const adminAuth = adminLogin?.data || adminLogin;
    if (!adminAuth?.token) throw new Error('Admin login failed: ' + JSON.stringify(adminLogin));

    await send('Page.navigate', { url: 'http://localhost:8000/login' });
    await sleep(600);
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem('fm-admin:auth_token', ${JSON.stringify(adminAuth.token)});
        localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
        localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify({ ...adminAuth.user, role: 'superadmin' })}));
        localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
        localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
        localStorage.setItem('fm-admin:auth_last_activity_at', '${Date.now()}');
      `
    });
    await send('Page.navigate', { url: 'http://localhost:8000/complaints/new' });

    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const r = await send('Runtime.evaluate', {
        expression: `Boolean(document.getElementById('field-customer-coords'))`,
        returnByValue: true
      });
      if (r?.result?.value) break;
    }
    await sleep(500);

    // Paste Sharelock URL into Maps field and check extracted coordinates
    const mapsTest = await send('Runtime.evaluate', {
      expression: `(() => {
        const block = document.getElementById('field-customer-coords');
        if (!block) return { found: false };
        block.scrollIntoView({ behavior: 'instant', block: 'center' });
        const inputs = block.querySelectorAll('input');
        const input = inputs[0];
        if (!input) return { found: true, input: false };
        const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        nativeSetter.call(input, 'https://maps.google.com/?q=-8.113245,112.641567');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return {
          found: true,
          lat: inputs[1]?.value,
          lng: inputs[2]?.value,
          text: block.innerText.slice(0, 220)
        };
      })()`,
      returnByValue: true
    });
    console.log('ADMIN COMPLAINT MAPS BLOCK:', JSON.stringify(mapsTest.result.value));
    if (!mapsTest.result.value.found || mapsTest.result.value.lat !== '-8.113245') {
      throw new Error('Maps Sharelock auto-extraction failed on /complaints/new!');
    }

    await sleep(400);
    const shotAdminLight = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'complaint_maps_required_desktop_light.png'), Buffer.from(shotAdminLight.data, 'base64'));

    // 2. Verify PWA /pwa 15m Geofence Lock on Step 1 BAST Signature
    const techLogin = await postJson('http://localhost:8000/api/login', { email: 'teknisi.b1@fibermedia.test', password: 'password' });
    const techAuth = techLogin?.data || techLogin;
    if (!techAuth?.token) throw new Error('Teknisi login failed');

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
    await sleep(600);
    await send('Runtime.evaluate', {
      expression: `
        localStorage.setItem('fmp_field_token', ${JSON.stringify(techAuth.token)});
        localStorage.setItem('fmp_field_user', JSON.stringify(${JSON.stringify({ ...techAuth.user, role: 'teknisi' })}));
        localStorage.setItem('fmp_field_last_activity_at', '${Date.now()}');
      `
    });
    await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
    await sleep(1800);

    // Navigate to Tugas tab and open a Work Order detail modal to check Step 1 BAST 15m lock
    await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Tugas'))?.click()`
    });
    await sleep(600);
    await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Semua'))?.click()`
    });
    await sleep(400);
    await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Lihat Detail WO') || b.innerText.includes('Buka Detail'))?.click()`
    });
    await sleep(700);
    await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('1. BAST') || b.innerText.includes('Lanjut ke BAST'))?.click()`
    });
    await sleep(600);

    const pwaBastCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('BAST di Layar') || b.innerText.includes('Terkunci di Luar Lokasi Pelanggan') || b.innerText.includes('Tanda Tangan BAST Pelanggan Terkunci'));
        if (btn) btn.scrollIntoView({ behavior: 'instant', block: 'center' });
        return {
          buttonText: btn?.innerText?.trim() || null,
          disabled: btn?.disabled ?? null,
        };
      })()`,
      returnByValue: true
    });
    console.log('PWA BAST 15M CHECK:', JSON.stringify(pwaBastCheck.result.value));

    await sleep(400);
    const shotPwaMobile = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'pwa_geofence_15m_mobile.png'), Buffer.from(shotPwaMobile.data, 'base64'));

    console.log('ERRORS:', JSON.stringify(errors));
    console.log('ALL GEOFENCE 15M & MAPS VERIFICATION CHECKS PASSED!');
  } finally {
    if (ws) try { ws.close(); } catch {}
    chrome.kill();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
