const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_verify_fix_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9346;
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + tmpDir,
    '--window-size=1400,900',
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

  // Switch to Light Mode (like user screenshot)
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 2000));
  await send('Runtime.evaluate', {
    expression: `
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `
  });
  await new Promise(r => setTimeout(r, 2500));

  const result = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const list = document.querySelector('[role="tablist"]');
        const activeTab = list.querySelector('[data-state="active"]');
        const wrench = activeTab.querySelector('svg');
        const text = activeTab.querySelector('span');
        const badge = activeTab.querySelector('[class*="bg-blue"]');

        const listRect = list.getBoundingClientRect();
        const tabRect = activeTab.getBoundingClientRect();
        const wrenchRect = wrench?.getBoundingClientRect();
        const textRect = text?.getBoundingClientRect();
        const badgeRect = badge?.getBoundingClientRect();

        return {
          list: {
            top: listRect.top,
            bottom: listRect.bottom,
            left: listRect.left,
            right: listRect.right,
            width: listRect.width,
            height: listRect.height
          },
          tab: {
            top: tabRect.top,
            bottom: tabRect.bottom,
            left: tabRect.left,
            right: tabRect.right,
            width: tabRect.width,
            height: tabRect.height,
            containedVerticallyInList: tabRect.top >= listRect.top && tabRect.bottom <= listRect.bottom,
            containedHorizontallyInList: tabRect.left >= listRect.left && tabRect.right <= listRect.right
          },
          wrench: wrenchRect ? {
            left: wrenchRect.left,
            right: wrenchRect.right,
            insideTabLeft: wrenchRect.left >= tabRect.left,
            marginFromTabLeft: wrenchRect.left - tabRect.left
          } : null,
          badge: badgeRect ? {
            left: badgeRect.left,
            right: badgeRect.right,
            insideTabRight: badgeRect.right <= tabRect.right,
            marginFromTabRight: tabRect.right - badgeRect.right
          } : null,
          clip: {
            x: Math.max(0, listRect.x - 20),
            y: Math.max(0, listRect.y - 20),
            width: listRect.width + 40,
            height: listRect.height + 40,
            scale: 1
          }
        };
      })()
    `,
    returnByValue: true
  });

  console.log('MEASUREMENT RESULT:', JSON.stringify(result.result.value, null, 2));

  // Capture Screenshot of the tab track
  if (result.result?.value?.clip) {
    const screenshot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: result.result.value.clip
    });
    fs.writeFileSync(path.join(__dirname, 'verified_tabs_fix.png'), Buffer.from(screenshot.data, 'base64'));
    console.log('Saved scratch/verified_tabs_fix.png');
  }

  chrome.kill();
  process.exit(0);
}
run();
