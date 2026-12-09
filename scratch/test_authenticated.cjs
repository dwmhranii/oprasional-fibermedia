const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function test() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_auth_test_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9777',
    '--user-data-dir=' + tmpDir,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9777/json', res => {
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
    if (m.method === 'Runtime.exceptionThrown') {
      console.log('>>> EXCEPTION:', JSON.stringify(m.params.exceptionDetails));
    }
    if (m.method === 'Console.messageAdded') {
      console.log('>>> CONSOLE:', m.params.message.level, m.params.message.text);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Console.enable');

  console.log('--- Step 1: Navigate to /login to establish origin ---');
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 2000));

  console.log('--- Step 2: Inject Auth Token & User into localStorage ---');
  const token = '89|zUficFgjVSSlftDYNf6qa4H7gdwPCV5K4c0azm5L782700c1';
  const user = {
    id: 9,
    name: "Super Admin",
    email: "superadmin@example.com",
    phone: "081200000001",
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
      console.log('Auth injected successfully into localStorage!');
    `
  });

  console.log('--- Step 3: Navigate to /psb ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 4000));

  let currentUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('URL at /psb:', currentUrl?.result?.value);
  let rawEval = await send('Runtime.evaluate', {
    expression: 'JSON.stringify({ bodyExists: !!document.body, rootExists: !!document.getElementById("root"), innerText: document.body?.innerText, outerHtmlLen: document.documentElement.outerHTML.length })'
  });
  console.log('rawEval at /psb:', rawEval?.result?.value);

  console.log('--- Step 4: Navigate to /complaints/2 ---');
  await send('Page.navigate', { url: 'http://localhost:8000/complaints/2' });
  await new Promise(r => setTimeout(r, 4000));

  currentUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('URL at /complaints/2:', currentUrl?.result?.value);
  let mainContent = await send('Runtime.evaluate', {
    expression: 'document.querySelector("main")?.innerHTML || document.getElementById("root")?.innerHTML'
  });
  console.log('mainContent length at /complaints/2:', mainContent?.result?.value?.length);
  console.log('mainContent preview at /complaints/2:\n', mainContent?.result?.value?.substring(0, 600));

  const html = await send('Runtime.evaluate', { expression: 'document.documentElement.outerHTML' });
  fs.writeFileSync('scratch/complaints2_dom.html', html?.result?.value || '');
  console.log('Saved scratch/complaints2_dom.html (length: ' + (html?.result?.value?.length || 0) + ')');

  const shot = await send('Page.captureScreenshot');
  if (shot && shot.data) {
    fs.writeFileSync('scratch/complaints2_screenshot.png', Buffer.from(shot.data, 'base64'));
    console.log('Saved scratch/complaints2_screenshot.png');
  }

  ws.close();
  chrome.kill();
  process.exit(0);
}
test().catch(e => { console.error(e); process.exit(1); });
