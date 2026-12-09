const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_tabs_verify_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9343;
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

  const authData = JSON.parse(fs.readFileSync(__dirname + '/token.json', 'utf8'));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${authData.token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authData.user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `,
    returnByValue: true
  });

  // Test in Light Mode first (like in user screenshot)
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 2000));
  await send('Runtime.evaluate', {
    expression: `
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `,
    returnByValue: true
  });
  await new Promise(r => setTimeout(r, 3000));

  // Capture clip around the tabs element
  const clip = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const el = document.querySelector('[role="tablist"]')?.closest('div.bg-white, div.dark\\:bg-slate-900');
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return {
          x: Math.max(0, rect.x - 20),
          y: Math.max(0, rect.y - 20),
          width: Math.min(1920, rect.width + 40),
          height: rect.height + 40,
          scale: 1
        };
      })()
    `,
    returnByValue: true
  });

  if (clip.result?.value) {
    const screenshot = await send('Page.captureScreenshot', { format: 'png', clip: clip.result.value });
    fs.writeFileSync(__dirname + '/tabs_spacing_light.png', Buffer.from(screenshot.data, 'base64'));
    console.log('Saved scratch/tabs_spacing_light.png');
  }

  // Full screenshot
  const fullScreenshot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(__dirname + '/psb_full_spacing.png', Buffer.from(fullScreenshot.data, 'base64'));
  console.log('Saved scratch/psb_full_spacing.png');

  chrome.kill();
  process.exit(0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
