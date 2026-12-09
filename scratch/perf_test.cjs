const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function test() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_perf_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9899',
    '--user-data-dir=' + tmpDir,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9899/json', res => {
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

  const requestTimes = new Map();

  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && cbs.has(m.id)) { cbs.get(m.id)(m.result); cbs.delete(m.id); }
    if (m.method === 'Network.requestWillBeSent') {
      requestTimes.set(m.params.requestId, {
        url: m.params.request.url,
        start: Date.now()
      });
    }
    if (m.method === 'Network.loadingFinished') {
      const req = requestTimes.get(m.params.requestId);
      if (req) {
        const duration = Date.now() - req.start;
        if (duration > 500) {
          console.log(`[SLOW REQUEST] ${duration}ms: ${req.url}`);
        } else {
          console.log(`[FAST REQUEST] ${duration}ms: ${req.url}`);
        }
      }
    }
    if (m.method === 'Network.loadingFailed') {
      const req = requestTimes.get(m.params.requestId);
      console.log(`[FAILED REQUEST] ${req ? req.url : m.params.requestId}: ${m.params.errorText}`);
    }
    if (m.method === 'Console.messageAdded') {
      console.log(`[CONSOLE] ${m.params.message.level}: ${m.params.message.text}`);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  console.log('--- Step 1: Login ---');
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 2000));

  const token = '89|zUficFgjVSSlftDYNf6qa4H7gdwPCV5K4c0azm5L782700c1';
  const user = {
    id: 9,
    name: "Super Admin",
    email: "superadmin@example.com",
    role: "superadmin",
    roles: ["Superadmin"],
    is_superadmin: true
  };
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `
  });

  console.log('\n--- Step 2: Navigate to /settings/dispatch ---');
  const navStart = Date.now();
  await send('Page.navigate', { url: 'http://localhost:8000/settings/dispatch' });

  // Poll every 500ms for up to 30 seconds to see when PageLoadingSkeleton disappears
  let loaded = false;
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 500));
    const check = await send('Runtime.evaluate', {
      expression: `
        ({
          hasSkeleton: !!document.querySelector('[aria-busy="true"]'),
          heading: document.querySelector('h1, h2')?.innerText,
          bodyTextLen: document.body.innerText.length
        })
      `,
      returnByValue: true
    });
    const val = check?.result?.value;
    if (val && !val.hasSkeleton && val.bodyTextLen > 200) {
      console.log(`\n>>> PAGE FINISHED RENDERING in ${Date.now() - navStart}ms!`);
      console.log('Heading:', val.heading);
      console.log('Body length:', val.bodyTextLen);
      loaded = true;
      break;
    }
    if (i % 10 === 0) {
      console.log(`Still waiting (${i * 500}ms)... Skeleton present: ${val?.hasSkeleton}, Text length: ${val?.bodyTextLen}`);
    }
  }

  if (!loaded) {
    console.log(`\n>>> PAGE STILL NOT LOADED after ${Date.now() - navStart}ms!`);
  }

  ws.close();
  chrome.kill();
  process.exit(0);
}
test().catch(e => { console.error(e); process.exit(1); });
