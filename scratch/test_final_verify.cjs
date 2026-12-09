const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function test() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_final_verify_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9988',
    '--user-data-dir=' + tmpDir,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9988/json', res => {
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
      console.log('>>> RUNTIME EXCEPTION:', JSON.stringify(m.params.exceptionDetails));
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  console.log('--- Step 1: Login ---');
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 2000));

  const authData = JSON.parse(fs.readFileSync('scratch/token.json', 'utf8'));
  await send('Runtime.evaluate', {
    expression: `
      localStorage.setItem('fm-admin:auth_token', '${authData.token}');
      localStorage.setItem('fm-admin:auth_token_type', 'Bearer');
      localStorage.setItem('fm-admin:auth_login_at', '${Date.now()}');
      localStorage.setItem('fm-admin:auth_user', JSON.stringify(${JSON.stringify(authData.user)}));
      localStorage.setItem('fm-admin:auth_is_superadmin', 'true');
    `
  });

  const routesToTest = [
    { name: 'PSB Management', url: 'http://localhost:8000/psb' },
    { name: 'Complaint Detail', url: 'http://localhost:8000/complaints/2' },
    { name: 'Customer List', url: 'http://localhost:8000/customers' },
    { name: 'User Management', url: 'http://localhost:8000/access/users' },
    { name: 'Network Nodes Hub', url: 'http://localhost:8000/network/nodes' },
    { name: 'SLA Dashboard', url: 'http://localhost:8000/admin/sla-breaches' }
  ];

  for (const r of routesToTest) {
    console.log(`\n--- Navigating to ${r.name} (${r.url}) ---`);
    await send('Page.navigate', { url: r.url });
    await new Promise(res => setTimeout(res, 2500));

    let result = await send('Runtime.evaluate', {
      expression: '({ currentUrl: window.location.href, heading: document.querySelector("h1, h2, [data-testid=\'page-header\']")?.innerText, rootHtmlLen: document.getElementById("root")?.innerHTML?.length })',
      returnByValue: true
    });
    console.log(`Result for ${r.name}:`, JSON.stringify(result?.result?.value));
  }

  ws.close();
  chrome.kill();
  process.exit(0);
}
test().catch(e => { console.error(e); process.exit(1); });
