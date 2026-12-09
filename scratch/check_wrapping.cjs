const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_check_wrap_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9348;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
    '--window-size=1920,1080',
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}/json`, res => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve(JSON.parse(b)));
    }).on('error', reject);
  });
  const ws = new WebSocket(data[0].webSocketDebuggerUrl);
  let id = 1;
  const cbs = new Map();
  function send(m, p = {}) {
    return new Promise(r => {
      const i = id++;
      cbs.set(i, r);
      ws.send(JSON.stringify({ id: i, method: m, params: p }));
    });
  }
  await new Promise(r => ws.onopen = r);
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && cbs.has(m.id)) { cbs.get(m.id)(m.result); cbs.delete(m.id); }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 1500));
  const authData = JSON.parse(fs.readFileSync(path.join(__dirname, 'token.json'), 'utf8'));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${authData.token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authData.user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `
  });

  for (const w of [1920, 1536, 1440, 1366, 1280]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://localhost:8000/customers/submissions?tab=installation' });
    await new Promise(r => setTimeout(r, 2000));

    const check = await send('Runtime.evaluate', {
      expression: `
        (() => {
          const list = document.querySelector('[role="tablist"]');
          if (!list) return { error: 'No tablist' };
          const triggers = Array.from(list.querySelectorAll('[role="tab"]'));
          const alur = list.parentElement.querySelector('div.flex:not([role="tablist"])');
          return {
            windowWidth: window.innerWidth,
            listWidth: list.getBoundingClientRect().width,
            listHeight: list.getBoundingClientRect().height,
            parentWidth: list.parentElement.getBoundingClientRect().width,
            alurWidth: alur ? alur.getBoundingClientRect().width : 0,
            triggers: triggers.map(t => ({
              text: t.innerText.replace(/\\s+/g, ' ').trim(),
              top: t.getBoundingClientRect().top,
              left: t.getBoundingClientRect().left,
              width: t.getBoundingClientRect().width,
              height: t.getBoundingClientRect().height
            })),
            isWrapped: triggers.some(t => Math.abs(t.getBoundingClientRect().top - triggers[0].getBoundingClientRect().top) > 5)
          };
        })()
      `,
      returnByValue: true
    });
    console.log('WIDTH ' + w + ':', JSON.stringify(check.result.value, null, 2));
  }
  chrome.kill();
  process.exit(0);
}
run();
