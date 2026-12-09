const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');

const ARTIFACT_DIR = 'C:/Users/Maharani/.gemini/antigravity/brain/3945e8cc-ba76-4a7d-a634-9ec31efa5a10';

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_verify_login_' + Date.now());
  const port = 9455;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,850',
    'about:blank',
  ]);

  let targets = null;
  for (let i = 0; i < 25; i++) {
    await sleep(350);
    try {
      targets = await new Promise((resolve, reject) => {
        http.get(`http://127.0.0.1:${port}/json`, (res) => {
          let b = '';
          res.on('data', (c) => (b += c));
          res.on('end', () => resolve(JSON.parse(b)));
        }).on('error', reject);
      });
      if (Array.isArray(targets) && targets.length > 0 && targets[0].webSocketDebuggerUrl) break;
    } catch {}
  }

  if (!targets || !targets[0]?.webSocketDebuggerUrl) {
    chrome.kill();
    throw new Error('Chrome DevTools target not ready');
  }

  const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
  let cmdId = 1;
  const cbs = new Map();
  const netLogs = [];
  const server500s = [];
  const consoleErrors = [];
  const fs = require('fs');

  let interceptMode = null; // 'json500' | 'html500' | null

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = cmdId++;
      cbs.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  ws.onmessage = async (event) => {
    const d = JSON.parse(event.data);
    if (d.method === 'Network.responseReceived') {
      const { url, status } = d.params.response;
      if (url.includes('/api/')) {
        netLogs.push(`${status} ${url}`);
        if (status >= 500 && !interceptMode) server500s.push(`${status} ${url}`);
      }
    }
    if (d.method === 'Network.loadingFailed') {
      netLogs.push(`FAILED ${d.params.errorText} (${d.params.requestId})`);
    }
    if (d.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(d.params.exceptionDetails?.exception?.description || 'Runtime exception');
    }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      consoleErrors.push(d.params.args?.map((a) => a.value || a.description).join(' ') || 'console.error');
    }
    if (d.method === 'Fetch.requestPaused') {
      const { requestId, request } = d.params;
      if (interceptMode && request.url.includes('/api/login')) {
        if (interceptMode === 'json500') {
          await send('Fetch.fulfillRequest', {
            requestId,
            responseCode: 500,
            responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
            body: Buffer.from(JSON.stringify({ message: 'Server Error' })).toString('base64'),
          });
        } else if (interceptMode === 'html500') {
          await send('Fetch.fulfillRequest', {
            requestId,
            responseCode: 500,
            responseHeaders: [{ name: 'Content-Type', value: 'text/html' }],
            body: Buffer.from('<html><body><h1>500 Server Error</h1></body></html>').toString('base64'),
          });
        }
      } else {
        await send('Fetch.continueRequest', { requestId }).catch(() => {});
      }
      return;
    }
    if (d.id && cbs.has(d.id)) {
      const { resolve } = cbs.get(d.id);
      cbs.delete(d.id);
      resolve(d.result);
    }
  };

  await new Promise((r) => (ws.onopen = r));
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  async function submitCredentials(user, pass) {
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const inputs = Array.from(document.querySelectorAll('form input'));
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(inputs[0], ${JSON.stringify(user)});
          inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
          setter.call(inputs[1], ${JSON.stringify(pass)});
          inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
        })()
      `,
    });
    await sleep(150);
    const t0 = Date.now();
    await send('Runtime.evaluate', {
      expression: `document.querySelector('form button[type="submit"]')?.click()`,
    });
    for (let i = 0; i < 40; i++) {
      await sleep(300);
      const st = await send('Runtime.evaluate', {
        expression: `(() => {
          const t = document.body.innerText;
          const btn = document.querySelector('form button[type="submit"]');
          return {
            loggedIn: t.includes('PENJAMINAN MUTU') || t.includes('QA Officer') || t.includes('Beranda'),
            errorText: document.body.innerText.includes('Terjadi kesalahan sistem')
              ? 'Terjadi kesalahan sistem...'
              : document.body.innerText.includes('Kredensial login')
              ? 'Kredensial login tidak sesuai...'
              : document.body.innerText.includes('Server Error')
              ? 'RAW Server Error!'
              : null,
            stillLoading: btn ? btn.disabled && btn.innerText.includes('Memverifikasi') : false,
            bodySnippet: t.slice(0, 400)
          };
        })()`,
        returnByValue: true,
      });
      const v = st.result?.value;
      if (v?.loggedIn || (!v?.stillLoading && v?.errorText)) {
        return { ...v, elapsedMs: Date.now() - t0 };
      }
    }
    return { timeout: true, elapsedMs: 12000 };
  }

  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  for (let i = 0; i < 20; i++) {
    await sleep(400);
    const r = await send('Runtime.evaluate', { expression: `document.body.innerText.includes('Masuk ke Akun')` });
    if (r.result?.value) break;
  }

  // Test 1: Simulated JSON 500 Server Error -> must NOT hang or show raw "Server Error"
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/login*' }] });
  interceptMode = 'json500';
  const json500Res = await submitCredentials('qa', 'password');

  // Test 2: Simulated HTML 500 Server Error -> must NOT throw SyntaxError into offline dummy
  interceptMode = 'html500';
  const html500Res = await submitCredentials('qa', 'password');
  interceptMode = null;
  await send('Fetch.disable');

  // Test 3: Wrong password rejection timing
  const wrongPassRes = await submitCredentials('qa', 'WrongPass123');

  // Test 4: Valid QA login
  const validLoginRes = await submitCredentials('qa', 'password');
  await sleep(2500); // wait for dashboard fetches (/api/work-orders, /api/attendance/today, etc.)

  // Capture Desktop Dark screenshot
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await send('Runtime.evaluate', { expression: `document.documentElement.classList.add('dark'); document.documentElement.classList.remove('light');` });
  await sleep(300);
  const darkDesktopShot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_qa_login_desktop_dark.png'), Buffer.from(darkDesktopShot.data, 'base64'));

  // Toggle to Desktop Light screenshot (click theme toggle or class check)
  await send('Runtime.evaluate', {
    expression: `(() => {
      const themeBtn = Array.from(document.querySelectorAll('header button')).find(b => b.getAttribute('title')?.toLowerCase().includes('mode') || b.innerHTML.includes('lucide-sun') || b.innerHTML.includes('lucide-moon'));
      if (themeBtn) themeBtn.click();
    })()`,
  });
  await sleep(400);
  const lightDesktopShot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_qa_login_desktop_light.png'), Buffer.from(lightDesktopShot.data, 'base64'));

  // Mobile Light & Dark (390x844)
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const mobileLightShot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_qa_login_mobile_light.png'), Buffer.from(mobileLightShot.data, 'base64'));

  await send('Runtime.evaluate', {
    expression: `(() => {
      const themeBtn = Array.from(document.querySelectorAll('header button')).find(b => b.getAttribute('title')?.toLowerCase().includes('mode') || b.innerHTML.includes('lucide-sun') || b.innerHTML.includes('lucide-moon'));
      if (themeBtn) themeBtn.click();
    })()`,
  });
  await sleep(400);
  const mobileDarkShot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ARTIFACT_DIR, 'verified_qa_login_mobile_dark.png'), Buffer.from(mobileDarkShot.data, 'base64'));

  console.log(JSON.stringify({
    json500Res,
    html500Res,
    wrongPassRes,
    validLoginRes,
    netLogs,
    server500s,
    consoleErrors,
  }, null, 2));

  ws.close();
  chrome.kill();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
