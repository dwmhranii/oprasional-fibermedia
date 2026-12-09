const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function testLogin() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_login_test_' + Date.now());
  const port = 9450;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + tmpDir,
    '--window-size=1366,850',
    'about:blank'
  ]);

  let data = null;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 400));
    try {
      data = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:' + port + '/json', r => {
          let b = ''; r.on('data', c => b += c); r.on('end', () => resolve(JSON.parse(b)));
        }).on('error', reject);
      });
      if (Array.isArray(data) && data.length > 0 && data[0].webSocketDebuggerUrl) break;
    } catch {}
  }

  const ws = new WebSocket(data[0].webSocketDebuggerUrl);
  let id = 1;
  const cbs = new Map();
  const netLogs = [];
  const consoleLogs = [];
  function send(m, p = {}) {
    return new Promise(r => {
      const i = id++; cbs.set(i, r);
      ws.send(JSON.stringify({ id: i, method: m, params: p }));
    });
  }
  ws.onmessage = e => {
    const d = JSON.parse(e.data);
    if (d.method === 'Network.responseReceived') {
      const { url, status } = d.params.response;
      if (url.includes('/api/')) netLogs.push(`${status} ${url}`);
    }
    if (d.method === 'Network.loadingFailed') {
      netLogs.push(`FAILED ${d.params.errorText} (${d.params.requestId})`);
    }
    if (d.method === 'Runtime.exceptionThrown') {
      consoleLogs.push(d.params.exceptionDetails?.exception?.description || 'Exception');
    }
    if (d.id && cbs.has(d.id)) { const cb = cbs.get(d.id); cbs.delete(d.id); cb(d.result); }
  };
  await new Promise(r => ws.onopen = r);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 500));
    const chk = await send('Runtime.evaluate', { expression: `document.body.innerText.includes('Masuk ke Akun')` });
    if (chk.result?.value) break;
  }

  // Fill email/username = qa and password = password using React-compatible setter
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const inputs = Array.from(document.querySelectorAll('form input'));
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(inputs[0], 'qa');
        inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
        setter.call(inputs[1], 'password');
        inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
      })()
    `
  });
  await new Promise(r => setTimeout(r, 300));

  const t0 = Date.now();
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.type === 'submit');
        if (btn) btn.click();
      })()
    `
  });

  let loggedIn = false;
  let errorShown = null;
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 500));
    const st = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const t = document.body.innerText;
          const alert = document.querySelector('[role="alert"]');
          return {
            loggedIn: t.includes('PENJAMINAN MUTU') || t.includes('QA Officer'),
            alert: alert ? alert.innerText : null,
            stillLoading: t.includes('Memverifikasi Sesi Lapangan')
          };
        })()
      `,
      returnByValue: true
    });
    const v = st.result?.value;
    if (v?.loggedIn) { loggedIn = true; break; }
    if (v?.alert) { errorShown = v.alert; break; }
  }

  console.log('Login test result:', { elapsedMs: Date.now() - t0, loggedIn, errorShown, netLogs, consoleLogs });
  ws.close();
  chrome.kill();
}
testLogin().catch(console.error);
