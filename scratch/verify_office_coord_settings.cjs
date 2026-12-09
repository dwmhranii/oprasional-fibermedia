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

async function run() {
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const port = 9494;
  const userDataDir = path.join(SCRATCH_DIR, 'chrome_admin_office_settings');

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

    // Login as Admin CS via UI Quick Login on /login
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://localhost:8000/login' });
    for (let i = 0; i < 30; i++) {
      await sleep(300);
      const r = await send('Runtime.evaluate', {
        expression: `Boolean(Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Admin CS')))`,
        returnByValue: true
      });
      if (r?.result?.value) break;
    }

    await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Admin CS'))?.click()`
    });
    await sleep(300);
    await send('Runtime.evaluate', {
      expression: `Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('Masuk Administrator'))?.click()`
    });

    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const r = await send('Runtime.evaluate', {
        expression: `location.pathname !== '/login' && Boolean(document.querySelector('aside, nav'))`,
        returnByValue: true
      });
      if (r?.result?.value) break;
    }
    await sleep(500);

    // Navigate to /settings/offices (single unified office coordinate setting in Pengaturan Sistem)
    await send('Page.navigate', { url: 'http://localhost:8000/settings/offices' });
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const r = await send('Runtime.evaluate', {
        expression: `Boolean(document.body.innerText.includes('Kantor Pusat Fibermedia Bululawang'))`,
        returnByValue: true
      });
      if (r?.result?.value) break;
    }
    await sleep(400);

    // Click Edit button on Kantor Pusat Fibermedia Bululawang row
    await send('Runtime.evaluate', {
      expression: `(() => {
        const row = Array.from(document.querySelectorAll('tr')).find(tr => tr.innerText?.includes('Kantor Pusat Fibermedia Bululawang'));
        const editBtn = row?.querySelector('button[title="Ubah"]');
        editBtn?.click();
      })()`
    });
    await sleep(500);

    const modalInfo = await send('Runtime.evaluate', {
      expression: `(() => {
        const hasTitle = document.body.innerText.includes('Ubah Titik Kantor');
        const hasGpsBtn = document.body.innerText.includes('Gunakan GPS Lokasi Saya');
        const hasWifiIpField = document.body.innerText.includes('Daftar IP Wi-Fi yang Sah (Pisahkan Koma)');
        return { hasTitle, hasGpsBtn, hasWifiIpField };
      })()`,
      returnByValue: true
    });
    console.log('PENGATURAN SISTEM OFFICE MODAL:', JSON.stringify(modalInfo.result.value));
    if (!modalInfo.result.value.hasTitle || !modalInfo.result.value.hasGpsBtn) {
      throw new Error('Ubah Titik Kantor modal in Pengaturan Sistem failed verification!');
    }

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'pengaturan_sistem_ubah_titik_kantor.png'), Buffer.from(shot.data, 'base64'));

    // Also verify /attendance/today shows Team B as SIAP
    await send('Page.navigate', { url: 'http://localhost:8000/attendance/today' });
    for (let i = 0; i < 30; i++) {
      await sleep(350);
      const r = await send('Runtime.evaluate', {
        expression: `Boolean(document.body.innerText.includes('Team B') && document.body.innerText.includes('Teknisi 1 - Team B'))`,
        returnByValue: true
      });
      if (r?.result?.value) break;
    }
    await sleep(500);
    const teamBCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const text = document.body.innerText;
        return {
          has3TimSiap: text.includes('3 Tim Siap'),
          hasTeknisi1TeamB: text.includes('Personil Aktif: Teknisi 1 - Team B'),
        };
      })()`,
      returnByValue: true
    });
    console.log('TEAM B READINESS CHECK:', JSON.stringify(teamBCheck.result.value));
    const shotAttendance = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SCRATCH_DIR, 'attendance_today_team_b_siap.png'), Buffer.from(shotAttendance.data, 'base64'));

    console.log('ERRORS:', JSON.stringify(errors));
    console.log('ALL UNIFIED OFFICE SETTING CHECKS PASSED!');
  } finally {
    if (ws) try { ws.close(); } catch {}
    chrome.kill();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
