const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function test() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_psb_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9444',
    '--user-data-dir=' + tmpDir,
    'about:blank'
  ]);

  await new Promise(r => setTimeout(r, 1500));
  const data = await new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:9444/json', res => {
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
      console.log('EXCEPTION:', JSON.stringify(m.params.exceptionDetails));
    }
    if (m.method === 'Console.messageAdded') {
      console.log('CONSOLE:', m.params.message.level, m.params.message.text);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Console.enable');

  console.log('--- Step 1: Login ---');
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise(r => setTimeout(r, 2000));
  await send('Runtime.evaluate', {
    expression: 'Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("Super Admin"))?.click()'
  });
  await new Promise(r => setTimeout(r, 500));
  await send('Runtime.evaluate', {
    expression: 'document.querySelector("button[type=\\"submit\\"]")?.click()'
  });
  await new Promise(r => setTimeout(r, 3000));

  console.log('--- Step 2: Navigate to /psb ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise(r => setTimeout(r, 4000));

  const urlRes = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('CURRENT URL at /psb:', JSON.stringify(urlRes));

  const fullHtml = await send('Runtime.evaluate', { expression: 'document.documentElement.outerHTML' });
  console.log('FULL HTML at /psb:\n', fullHtml?.result?.value);

  const screenshot = await send('Page.captureScreenshot');
  if (screenshot && screenshot.data) {
    fs.writeFileSync('scratch/psb_screenshot.png', Buffer.from(screenshot.data, 'base64'));
    console.log('Saved scratch/psb_screenshot.png');
  }

  ws.close();
  chrome.kill();
  process.exit(0);
}
test().catch(e => { console.error(e); process.exit(1); });
