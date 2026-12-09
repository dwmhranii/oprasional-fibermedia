const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_psb_css_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9335;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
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

  const authData = JSON.parse(fs.readFileSync(__dirname + '/token.json', 'utf8'));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${authData.token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authData.user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `
  });

  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 3500));

  // Take screenshot to check visual rendering!
  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(__dirname + '/psb_headless.png', Buffer.from(screenshot.data, 'base64'));
  console.log('Saved screenshot to scratch/psb_headless.png');

  const check = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const activeTabContent = document.querySelector('[role="tabpanel"]:not([hidden])');
        if (!activeTabContent) return { error: 'No active tab content' };
        const rect = activeTabContent.getBoundingClientRect();
        const statCards = activeTabContent.querySelector('.grid');
        const filterBar = activeTabContent.querySelector('input');
        const table = activeTabContent.querySelector('table');
        return {
          contentRect: { top: rect.top, height: rect.height, width: rect.width },
          hasStatCards: !!statCards,
          hasFilterBar: !!filterBar,
          hasTable: !!table,
          innerHTMLSnippet: activeTabContent.innerHTML.substring(0, 400),
          activeTabContentStyle: window.getComputedStyle(activeTabContent).display
        };
      })()
    `
  });
  console.log('DOM check:', JSON.stringify(check.result?.value, null, 2));

  chrome.kill();
  process.exit(0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
