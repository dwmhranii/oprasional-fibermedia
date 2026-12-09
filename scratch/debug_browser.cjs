const { spawn } = require('child_process');
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function main() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_debug_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });

  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const port = 9222;

  const chrome = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    'about:blank',
  ]);

  let targets = null;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 200));
    try {
      const data = await new Promise((resolve, reject) => {
        http.get(`http://127.0.0.1:${port}/json`, (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => resolve(JSON.parse(body)));
        }).on('error', reject);
      });
      if (data && data.length > 0) {
        targets = data;
        break;
      }
    } catch {}
  }

  const page = targets.find((t) => t.type === 'page') || targets[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);

  let id = 1;
  const callbacks = new Map();

  function send(method, params = {}) {
    return new Promise((resolve) => {
      const msgId = id++;
      callbacks.set(msgId, resolve);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  await new Promise((r) => (ws.onopen = r));

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && callbacks.has(msg.id)) {
      callbacks.get(msg.id)(msg.result);
      callbacks.delete(msg.id);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('>>> EXCEPTION:', msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    }
    if (msg.method === 'Console.messageAdded') {
      console.log('>>> CONSOLE:', msg.params.message.level, msg.params.message.text);
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Console.enable');

  console.log('\n--- Navigating to http://localhost:8000/login ---');
  await send('Page.navigate', { url: 'http://localhost:8000/login' });
  await new Promise((r) => setTimeout(r, 2000));

  // Click the quick test account button for Super Admin
  console.log('Clicking Super Admin quick login button...');
  await send('Runtime.evaluate', {
    expression: `
      const buttons = Array.from(document.querySelectorAll('button'));
      const superBtn = buttons.find(b => b.textContent.includes('Super Admin'));
      if (superBtn) {
        superBtn.click();
      }
    `
  });
  await new Promise((r) => setTimeout(r, 500));

  // Click submit button "Masuk Portal Manajemen"
  console.log('Clicking Submit Login button...');
  await send('Runtime.evaluate', {
    expression: `
      const submitBtn = document.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.click();
      }
    `
  });
  await new Promise((r) => setTimeout(r, 3000));

  let currentUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('After login URL:', currentUrl?.result?.value);

  // Now navigate to /psb
  console.log('\n--- Navigating to /psb ---');
  await send('Page.navigate', { url: 'http://localhost:8000/psb' });
  await new Promise((r) => setTimeout(r, 3000));

  currentUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('URL at /psb:', currentUrl?.result?.value);
  let bodyLen = await send('Runtime.evaluate', { expression: 'document.body.innerText.length' });
  console.log('Visible text length at /psb:', bodyLen?.result?.value);
  let pageTitle = await send('Runtime.evaluate', { expression: 'document.querySelector("h1, h2, h3")?.innerText' });
  console.log('Heading on /psb:', pageTitle?.result?.value);

  // Now navigate to /complaints/2
  console.log('\n--- Navigating to /complaints/2 ---');
  await send('Page.navigate', { url: 'http://localhost:8000/complaints/2' });
  await new Promise((r) => setTimeout(r, 3000));

  currentUrl = await send('Runtime.evaluate', { expression: 'window.location.href' });
  console.log('URL at /complaints/2:', currentUrl?.result?.value);
  bodyLen = await send('Runtime.evaluate', { expression: 'document.body.innerText.length' });
  console.log('Visible text length at /complaints/2:', bodyLen?.result?.value);
  pageTitle = await send('Runtime.evaluate', { expression: 'document.querySelector("h1, h2, h3")?.innerText' });
  console.log('Heading on /complaints/2:', pageTitle?.result?.value);

  const errorCards = await send('Runtime.evaluate', {
    expression: 'document.body.innerText.substring(0, 400)'
  });
  console.log('Content preview on /complaints/2:\n', errorCards?.result?.value);

  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch(console.error);
