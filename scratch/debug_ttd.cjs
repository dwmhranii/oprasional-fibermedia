const http = require('http');
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

async function run() {
  const tmpDir = path.join(os.tmpdir(), 'chrome_pwa_debug_' + Date.now());
  fs.mkdirSync(tmpDir, { recursive: true });
  const port = 9340;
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
    if (m.method === 'Runtime.exceptionThrown') {
      console.log('>>> [EXCEPTION]:', m.params.exceptionDetails.text, m.params.exceptionDetails.exception?.description || '', m.params.exceptionDetails.stackTrace?.callFrames || '');
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      const args = m.params.args.map(a => a.value || a.description || '').join(' ');
      if (m.params.type === 'error') {
        console.log('>>> [CONSOLE ERROR]:', args);
      }
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');

  console.log('Navigating to http://localhost:8000/pwa...');
  await send('Page.navigate', { url: 'http://localhost:8000/pwa' });
  await new Promise(r => setTimeout(r, 2000));

  // Perform login on PWA screen using nativeValueSetter
  console.log('Logging in as teknisi.c1...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const setVal = (el, val) => {
        const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        nativeSetter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const inputs = document.querySelectorAll('input');
      if (inputs.length >= 2) {
        setVal(inputs[0], 'teknisi.c1');
        setVal(inputs[1], 'password');
        const submitBtn = document.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.click();
        return 'Submitted login';
      }
      return 'Login inputs not found';
    })()`
  });
  await new Promise(r => setTimeout(r, 3000));

  // Check current page
  const pageState = await send('Runtime.evaluate', {
    expression: `document.body.innerText.substring(0, 200)`
  });
  console.log('Post-login page state:', pageState.result?.value);

  // Click on ticket
  console.log('Searching for ticket...');
  const clickTicket = await send('Runtime.evaluate', {
    expression: `(() => {
      const el = Array.from(document.querySelectorAll('*')).find(e => e.innerText && e.innerText.includes('COMP-20261122-0001'));
      if (el) {
        el.click();
        return 'Clicked ticket';
      }
      return 'Ticket not found';
    })()`
  });
  console.log('Click ticket result:', clickTicket.result?.value);
  await new Promise(r => setTimeout(r, 1500));

  // Click BAST tab
  console.log('Clicking BAST tab...');
  const clickBast = await send('Runtime.evaluate', {
    expression: `(() => {
      const el = Array.from(document.querySelectorAll('button, div')).find(e => e.innerText && e.innerText.trim() === 'BAST');
      if (el) {
        el.click();
        return 'Clicked BAST tab';
      }
      return 'BAST tab not found';
    })()`
  });
  console.log('Click BAST result:', clickBast.result?.value);
  await new Promise(r => setTimeout(r, 1500));

  // Now click Tanda Tangani BAST di Layar
  console.log('Clicking TTD BAST button...');
  const clickTtd = await send('Runtime.evaluate', {
    expression: `(() => {
      const el = Array.from(document.querySelectorAll('button')).find(e => e.innerText && (e.innerText.includes('Tanda Tangani BAST') || e.innerText.includes('Ubah Tanda Tangan')));
      if (el) {
        el.click();
        return 'Clicked TTD button: ' + el.innerText;
      }
      return 'TTD button not found';
    })()`
  });
  console.log('Click TTD result:', clickTtd.result?.value);
  await new Promise(r => setTimeout(r, 2000));

  const afterTtdState = await send('Runtime.evaluate', {
    expression: `document.body.innerText`
  });
  console.log('After TTD click body length:', afterTtdState.result?.value?.length || 0);

  // Capture screenshot
  const screenshotData = await send('Page.captureScreenshot', { format: 'png' });
  if (screenshotData && screenshotData.result) {
    fs.writeFileSync(path.join(__dirname, 'pwa_ttd_debug.png'), Buffer.from(screenshotData.result.data, 'base64'));
    console.log('Saved pwa_ttd_debug.png');
  }

  ws.close();
  chrome.kill();
}

run().catch(console.error);
