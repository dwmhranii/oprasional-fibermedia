const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function test() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_trace_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9877',
    '--user-data-dir=' + tmpDir,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9877/json', res => {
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
      console.log('>>> CONSOLE [' + m.params.message.level + ']:', m.params.message.text);
    }
    if (m.method === 'Network.responseReceived') {
      const resp = m.params.response;
      console.log('>>> NET RESP:', resp.status, resp.url, resp.mimeType);
    }
    if (m.method === 'Network.loadingFailed') {
      console.log('>>> NET FAIL:', m.params.errorText, m.params.requestId);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Console.enable');
  await send('Network.enable');

  console.log('--- Step 1: Login ---');
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 2000));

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
    `
  });

  console.log('\n--- Step 2: Navigate directly to /complaints/2 ---');
  await send('Page.navigate', { url: 'http://localhost:8000/complaints/2' });
  await new Promise(r => setTimeout(r, 6000));

  const readyState = await send('Runtime.evaluate', { expression: 'document.readyState' });
  console.log('document.readyState:', readyState?.result?.value);

  const bodyTag = await send('Runtime.evaluate', { expression: 'document.body ? "body exists" : "NO BODY"' });
  console.log('document.body status:', bodyTag?.result?.value);

  const rootEl = await send('Runtime.evaluate', { expression: 'document.getElementById("root") ? "root exists" : "NO ROOT"' });
  console.log('root element status:', rootEl?.result?.value);

  const rootHtml = await send('Runtime.evaluate', { expression: 'document.getElementById("root")?.innerHTML' });
  console.log('root innerHTML length:', rootHtml?.result?.value?.length);

  ws.close();
  chrome.kill();
  process.exit(0);
}
test().catch(e => { console.error(e); process.exit(1); });
