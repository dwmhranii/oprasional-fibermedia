const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_test_norap_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9349;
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

  await send('Page.navigate', { url: 'http://localhost:8000/customers/submissions?tab=installation' });
  await new Promise(r => setTimeout(r, 2000));
  await send('Runtime.evaluate', {
    expression: `
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    `
  });
  await new Promise(r => setTimeout(r, 1000));

  // Apply non-wrapping classes in live DOM to inspect
  const evalResult = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const list = document.querySelector('[role="tablist"]');
        list.className = 'inline-flex items-center bg-slate-100 dark:bg-slate-800/90 p-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 gap-1 sm:gap-1.5 shrink-0 overflow-x-auto';
        const triggers = Array.from(list.querySelectorAll('[role="tab"]'));
        triggers.forEach(t => {
          t.classList.remove('flex-1');
          t.classList.add('flex-initial', 'shrink-0', 'whitespace-nowrap');
        });

        const listRect = list.getBoundingClientRect();
        const parentRect = list.parentElement.getBoundingClientRect();
        return {
          parentWidth: parentRect.width,
          listWidth: listRect.width,
          listHeight: listRect.height,
          triggers: triggers.map(t => {
            const r = t.getBoundingClientRect();
            return {
              text: t.innerText.replace(/\\s+/g, ' ').trim(),
              left: r.left,
              top: r.top,
              width: r.width,
              height: r.height
            };
          }),
          isSingleLine: triggers.every(t => Math.abs(t.getBoundingClientRect().top - triggers[0].getBoundingClientRect().top) < 2),
          clip: {
            x: Math.max(0, parentRect.x - 10),
            y: Math.max(0, parentRect.y - 10),
            width: parentRect.width + 20,
            height: parentRect.height + 20,
            scale: 1
          }
        };
      })()
    `,
    returnByValue: true
  });

  console.log('DOM TEST RESULT:', JSON.stringify(evalResult.result.value, null, 2));

  if (evalResult.result?.value?.clip) {
    const screenshot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: evalResult.result.value.clip
    });
    fs.writeFileSync(path.join(__dirname, 'test_single_line.png'), Buffer.from(screenshot.data, 'base64'));
    console.log('Saved scratch/test_single_line.png');
  }

  chrome.kill();
  process.exit(0);
}
run();
